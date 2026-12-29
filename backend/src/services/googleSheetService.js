import { google } from "googleapis";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import logger from "../utils/logger.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const credentialsPath = path.resolve(__dirname, "../config/google-credentials.json");

const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];

let cachedClient = null;

function getSheetsContext() {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  const sheetName = process.env.GOOGLE_SHEET_NAME || "Sheet1";

  if (!spreadsheetId) {
    throw new Error("Missing required env var: GOOGLE_SHEET_ID");
  }

  if (cachedClient) {
    return { sheets: cachedClient, spreadsheetId, sheetName };
  }

  let credentials;
  // Priority 1: Environment Variable (as JSON string)
  if (process.env.GOOGLE_CREDENTIALS) {
    try {
      credentials = JSON.parse(process.env.GOOGLE_CREDENTIALS);
      logger.info("✅ Using Google credentials from environment variable");
    } catch (err) {
      logger.error("❌ Failed to parse GOOGLE_CREDENTIALS environment variable as JSON");
    }
  }

  // Priority 2: Local File
  if (!credentials) {
    if (fs.existsSync(credentialsPath)) {
      try {
        credentials = JSON.parse(fs.readFileSync(credentialsPath, "utf-8"));
        logger.info("✅ Using Google credentials from local file");
      } catch (err) {
        logger.error(`❌ Failed to parse local credentials file at: ${credentialsPath}`);
      }
    }
  }

  if (!credentials) {
    throw new Error(`Google credentials not found. Please provide GOOGLE_CREDENTIALS env var or place the file at: ${credentialsPath}`);
  }

  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: SCOPES,
  });
  cachedClient = google.sheets({ version: "v4", auth });

  return { sheets: cachedClient, spreadsheetId, sheetName };
}

export async function readGoogleSheetData() {
  const { sheets, spreadsheetId, sheetName } = getSheetsContext();
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${sheetName}!A:F`,
  });

  const rows = response.data.values || [];
  const [_headers, ...data] = rows;

  return data.map((row) => ({
    name: row[0] ? String(row[0]).trim() : "",
    email: row[1] ? String(row[1]).trim() : "",
    status: row[2] ? String(row[2]).trim() : "",
    company: row[3] ? String(row[3]).trim() : "",
    role: row[4] ? String(row[4]).trim() : "",
    note: row[5] ? String(row[5]).trim() : "",
  }));
}

export async function updateStatusInGoogleSheet(
  rowIndex,
  status,
  retries = 3,
  backoff = 2000,
  note = undefined,
) {
  const { sheets, spreadsheetId, sheetName } = getSheetsContext();
  try {
    if (note !== undefined) {
      await sheets.spreadsheets.values.batchUpdate({
        spreadsheetId,
        requestBody: {
          valueInputOption: "RAW",
          data: [
            { range: `${sheetName}!C${rowIndex}`, values: [[status]] },
            { range: `${sheetName}!F${rowIndex}`, values: [[note]] },
          ],
        },
      });
      logger.info(`📝 Sheet updated → Row ${rowIndex}, Status: ${status}${note ? ` (${note})` : ""}`);
    } else {
      const range = `${sheetName}!C${rowIndex}`;
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range,
        valueInputOption: "RAW",
        requestBody: {
          values: [[status]],
        },
      });
      logger.info(`📝 Sheet updated → Row ${rowIndex}, Status: ${status}`);
    }
  } catch (error) {
    if (error.code === 429 && retries > 0) {
      logger.warn(`⚠️ Google Sheets API rate limit exceeded. Retrying in ${backoff}ms...`);
      await new Promise((resolve) => setTimeout(resolve, backoff));
      return updateStatusInGoogleSheet(rowIndex, status, retries - 1, backoff * 2, note);
    }
    throw error;
  }
}

export async function batchUpdateStatusesInGoogleSheet(
  updates,
  retries = 3,
  backoff = 2000,
) {
  if (!updates || updates.length === 0) return;

  const { sheets, spreadsheetId, sheetName } = getSheetsContext();
  const data = [];
  for (const item of updates) {
    data.push({
      range: `${sheetName}!C${item.rowNumber}`,
      values: [[item.status]],
    });
    if (item.note !== undefined) {
      data.push({
        range: `${sheetName}!F${item.rowNumber}`,
        values: [[item.note]],
      });
    }
  }

  try {
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId,
      requestBody: {
        valueInputOption: "RAW",
        data,
      },
    });
    logger.info(`📝 Sheet batch updated → ${updates.length} row(s)`);
  } catch (error) {
    if (error.code === 429 && retries > 0) {
      logger.warn(`⚠️ Google Sheets API rate limit exceeded. Retrying batch in ${backoff}ms...`);
      await new Promise((resolve) => setTimeout(resolve, backoff));
      return batchUpdateStatusesInGoogleSheet(updates, retries - 1, backoff * 2);
    }
    throw error;
  }
}
