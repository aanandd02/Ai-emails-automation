const sharedIdentity = {
  name: "Anand Shukla",
  location: "Mirzapur, Uttar Pradesh, India",
  phone: "+91-9076823328",
  email: "aanandd9076@gmail.com",
  education: {
    institution: "Indian Institute of Information Technology Nagpur",
    shortInstitution: "IIIT Nagpur",
    degree: "Bachelor of Technology in Electronics and Communication Engineering",
    shortDegree: "B.Tech ECE",
    timeline: "Nov 2022 – Jun 2026",
    gradYear: "2026",
    coursework: [
      "Database Management Systems",
      "Data Structures & Algorithms",
      "Object-Oriented Programming",
      "Operating Systems",
      "Computer Networks",
    ],
  },
  links: {
    portfolio: "https://anand-shukla02.onrender.com/",
    resume: "https://drive.google.com/file/d/1Ps9Ep7HMULGcaufqfZLQvyjiqZlx_qUx/view?usp=drivesdk",
    linkedin: "https://www.linkedin.com/in/aanandd02",
    github: "https://github.com/aanandd02",
    leetcode: "https://leetcode.com/u/aanandd02",
  },
  achievements: {
    leetcode: {
      title: "LeetCode Knight",
      rating: 2006,
      topPercent: "2.44%",
      problemsSolved: "400+",
    },
    deployedSystems: "Built and deployed backend applications using Node.js, MongoDB, MySQL and AWS",
  },
};

const dataEngineerExperience = [
  {
    company: "KFintech",
    role: "Data Engineer",
    timeline: "Sep 2026 – Present",
    location: "India",
    highlights: [
      "Write Python scripts and SQL queries to validate end-to-end data pipelines and check data accuracy across AWS-hosted datasets and YugabyteDB.",
      "Perform source-to-target and record-level checks, compare processed data across systems, and investigate mismatches during pipeline validation.",
    ],
    techStack: ["Python", "SQL", "AWS", "YugabyteDB", "Data Pipeline Validation", "Data Reconciliation"],
  },
  {
    company: "Synup",
    role: "SDE Intern",
    timeline: "Jan 2026 – Apr 2026",
    location: "Bengaluru, Karnataka, India",
    highlights: [
      "Built a serverless, event-driven fan-out pipeline using AWS Lambda, MySQL and Elasticsearch to process application events across services.",
      "Resolved a concurrency-related race condition by implementing transaction-safe MySQL updates to maintain consistency across distributed workflows.",
    ],
    techStack: ["AWS Lambda", "MySQL", "Elasticsearch", "Event-Driven Pipelines"],
  },
  {
    company: "BrandX",
    role: "SDE Intern",
    timeline: "Oct 2025 – Jan 2026",
    location: "Noida, India",
    highlights: [
      "Developed a booking system using Node.js and MongoDB with atomic slot allocation and reservation workflows for concurrent booking requests.",
      "Improved database query patterns and introduced compound indexes to support efficient API responses under peak traffic.",
    ],
    techStack: ["Node.js", "MongoDB", "Compound Indexing", "Query Optimization"],
  },
];

const sdeAiExperience = [
  {
    company: "KFintech",
    role: "Data Engineer",
    timeline: "Sep 2026 – Present",
    location: "India",
    highlights: [
      "Develop Python scripts and SQL queries to validate data pipelines and verify data accuracy across AWS-hosted datasets and YugabyteDB.",
      "Run source-to-target and record-level checks, investigate data mismatches, and work with data across cloud and database systems.",
    ],
    techStack: ["Python", "SQL", "AWS", "YugabyteDB", "Data Validation"],
  },
  {
    company: "Synup",
    role: "SDE Intern",
    timeline: "Jan 2026 – Apr 2026",
    location: "Bengaluru, Karnataka, India",
    highlights: [
      "Built a serverless microservices pipeline using AWS Lambda, MySQL and Elasticsearch for event-driven fan-out processing.",
      "Fixed a race condition by implementing transaction-safe MySQL updates across concurrent services to preserve data consistency.",
    ],
    techStack: ["AWS Lambda", "MySQL", "Elasticsearch", "Microservices"],
  },
  {
    company: "BrandX",
    role: "SDE Intern",
    timeline: "Oct 2025 – Jan 2026",
    location: "Noida, India",
    highlights: [
      "Developed a booking module using Node.js and MongoDB with atomic slot allocation and reservation workflows for concurrent requests.",
      "Restructured database queries and introduced compound indexes to improve API responsiveness under peak traffic.",
    ],
    techStack: ["Node.js", "MongoDB", "REST APIs", "Compound Indexing"],
  },
];

const dataEngineerProjects = [
  {
    name: "Multimodal Document Intelligence",
    tagline: "Asynchronous OCR & Vision LLM data extraction pipeline",
    tech: ["Python", "FastAPI", "OCR", "Vision LLM", "OpenCV", "AWS S3", "SQS", "Lambda"],
    highlights: [
      "Built an invoice and business-document processing pipeline combining OCR and vision-language models to extract structured JSON data.",
      "Designed asynchronous S3, SQS and Lambda workflows with validation, confidence scoring and failure handling for document-processing tasks.",
    ],
  },
  {
    name: "Enterprise RAG and Agent Platform",
    tagline: "Ingestion, hybrid vector retrieval & multi-tool agent workflows",
    tech: ["Python", "FastAPI", "LangGraph", "Qdrant", "PostgreSQL", "Redis", "Celery", "Docker"],
    highlights: [
      "Built PDF/DOCX ingestion and retrieval workflows using parsing, semantic chunking, embeddings, hybrid search, reranking and citation-grounded answers.",
      "Implemented asynchronous ingestion with Redis and Celery, plus a multi-tool agent supporting knowledge retrieval and PostgreSQL tools.",
    ],
  },
  {
    name: "AI Code Intelligence and Review Agent",
    tagline: "Repository-aware AST chunking & semantic code search",
    tech: ["Python", "FastAPI", "React", "Qdrant", "Tree-sitter", "Docker"],
    highlights: [
      "Developed a repository-aware coding assistant that indexes source code for semantic search and generates context-aware explanations and reviews.",
      "Used Tree-sitter-based code chunking and vector retrieval to provide relevant repository context for code analysis and patch suggestions.",
    ],
  },
];

const sdeAiProjects = [
  {
    name: "SikhoFlow – AI-Powered Coaching Management SaaS",
    tagline: "Multi-tenant SaaS with Gemini AI tutor, WebSockets & AWS Serverless",
    tech: ["React", "Node.js", "AWS", "Google Gemini", "WebSockets", "Lambda", "API Gateway", "DynamoDB"],
    highlights: [
      "Built a multi-tenant coaching platform with a financial ERP, role-based dashboards and workflows for learners, assessments and administration.",
      "Integrated Google Gemini for an AI virtual tutor and assessment generation; developed WebSocket-based real-time features and proctoring workflows.",
      "Designed a serverless AWS backend using Lambda, API Gateway and DynamoDB to support application services and cloud deployment.",
    ],
  },
  {
    name: "SVR Logistics and E-Bilty Management System",
    tagline: "Role-based logistics platform with digital bilty workflows",
    tech: ["Node.js", "Express.js", "REST APIs", "JWT", "Middleware Architecture"],
    highlights: [
      "Developed a logistics management application with JWT-based role authentication, admin workflows and digital bilty generation.",
      "Designed REST APIs with middleware-based request validation, centralized error handling and structured backend workflows.",
    ],
  },
  {
    name: "CodeSavant-AI – AI Code Review Platform",
    tagline: "Multi-language AI code review with Auth0 & rate limiting",
    tech: ["Node.js", "React", "Groq LLM", "Auth0", "Express.js"],
    highlights: [
      "Built an AI code review platform that analyzes submissions across five programming languages and generates structured feedback.",
      "Implemented Auth0 authentication, API rate limiting and structured JSON response handling for reliable review workflows.",
    ],
  },
];

const dataEngineerSkills = {
  programming: ["Python", "SQL", "Java", "JavaScript"],
  dataEngineering: [
    "Data Pipeline Validation",
    "Data Quality Checks",
    "Source-to-Target Validation",
    "Data Reconciliation",
    "Python Scripting",
    "SQL Queries",
  ],
  databases: ["YugabyteDB", "PostgreSQL", "MySQL", "MongoDB", "DynamoDB", "Redis", "Elasticsearch", "Qdrant"],
  cloudDevOps: ["S3", "SQS", "Lambda", "EC2", "API Gateway", "CloudWatch", "Docker", "Git", "GitHub", "Postman"],
  frameworks: ["FastAPI", "LangChain", "LangGraph", "LlamaIndex", "Hugging Face Transformers"],
};

const sdeAiSkills = {
  programming: ["Java", "Python", "JavaScript", "SQL"],
  backend: ["Node.js", "Express.js", "FastAPI", "REST APIs", "WebSockets", "JWT", "Microservices"],
  cloudDevOps: ["AWS Lambda", "EC2", "API Gateway", "S3", "SQS", "SNS", "CloudWatch", "Docker", "Git", "GitHub"],
  databases: ["MySQL", "PostgreSQL", "MongoDB", "YugabyteDB", "Redis", "DynamoDB", "Elasticsearch"],
  aiDeveloperTools: ["OpenAI API", "Google Gemini API", "Groq LLM", "LangChain", "LangGraph", "Qdrant", "Tree-sitter", "Postman"],
};

const dataEngineerRawResume = `
Anand Shukla
DATA ENGINEER | PYTHON · SQL · AWS
Mirzapur, Uttar Pradesh, India | +91-9076823328 | aanandd9076@gmail.com
LinkedIn | GitHub | LeetCode

PROFESSIONAL SUMMARY
Data Engineer with hands-on experience in Python, SQL and AWS, currently validating data pipelines across AWS-hosted datasets and YugabyteDB. Experienced in writing data-quality scripts, performing source-to-target checks, investigating data mismatches, and developing backend services and cloud-based processing workflows.

EDUCATION
Indian Institute of Information Technology Nagpur | Bachelor of Technology in Electronics and Communication Engineering (Nov 2022 – Jun 2026)
Relevant Coursework: Database Management Systems, Data Structures and Algorithms, Operating Systems, Computer Networks

TECHNICAL SKILLS
Programming: Python, SQL, Java, JavaScript
Data Engineering: Data Pipeline Validation, Data Quality Checks, Source-to-Target Validation, Data Reconciliation, Python Scripting, SQL Queries
Databases: YugabyteDB, PostgreSQL, MySQL, MongoDB, DynamoDB, Redis, Elasticsearch, Qdrant
AWS / DevOps: S3, SQS, Lambda, EC2, API Gateway, CloudWatch, Docker, Git, GitHub, Postman
Frameworks: FastAPI, LangChain, LangGraph, LlamaIndex, Hugging Face Transformers

EXPERIENCE
KFintech | Data Engineer | Sep 2026 – Present | India
• Write Python scripts and SQL queries to validate end-to-end data pipelines and check data accuracy across AWS-hosted datasets and YugabyteDB.
• Perform source-to-target and record-level checks, compare processed data across systems, and investigate mismatches during pipeline validation.

Synup | SDE Intern | Jan 2026 – Apr 2026 | Bengaluru, Karnataka, India
• Built a serverless, event-driven fan-out pipeline using AWS Lambda, MySQL and Elasticsearch to process application events across services.
• Resolved a concurrency-related race condition by implementing transaction-safe MySQL updates to maintain consistency across distributed workflows.

BrandX | SDE Intern | Oct 2025 – Jan 2026 | Noida, India
• Developed a booking system using Node.js and MongoDB with atomic slot allocation and reservation workflows for concurrent booking requests.
• Improved database query patterns and introduced compound indexes to support efficient API responses under peak traffic.

PROJECTS
Multimodal Document Intelligence (Python, FastAPI, OCR, Vision LLM, OpenCV, AWS S3, SQS, Lambda)
• Built an invoice and business-document processing pipeline combining OCR and vision-language models to extract structured JSON data.
• Designed asynchronous S3, SQS and Lambda workflows with validation, confidence scoring and failure handling for document-processing tasks.

Enterprise RAG and Agent Platform (Python, FastAPI, LangGraph, Qdrant, PostgreSQL, Redis, Celery, Docker)
• Built PDF/DOCX ingestion and retrieval workflows using parsing, semantic chunking, embeddings, hybrid search, reranking and citation-grounded answers.
• Implemented asynchronous ingestion with Redis and Celery, plus a multi-tool agent supporting knowledge retrieval and PostgreSQL tools.

AI Code Intelligence and Review Agent (Python, FastAPI, React, Qdrant, Tree-sitter, Docker)
• Developed a repository-aware coding assistant that indexes source code for semantic search and generates context-aware explanations and reviews.
• Used Tree-sitter-based code chunking and vector retrieval to provide relevant repository context for code analysis and patch suggestions.

ACHIEVEMENTS
• LeetCode Knight with a contest rating of 2006; ranked in the top 2.44% globally and solved 400+ problems across data structures and algorithms.
• Built and deployed backend applications using Node.js, MongoDB, MySQL and AWS, applying API design and database fundamentals.
`.trim();

const sdeAiRawResume = `
Anand Shukla
AI SOFTWARE ENGINEER | BACKEND & CLOUD
Mirzapur, Uttar Pradesh, India | +91-9076823328 | aanandd9076@gmail.com
LinkedIn | GitHub | LeetCode

PROFESSIONAL SUMMARY
AI Software Engineer with experience building backend services, REST APIs, serverless applications and database-driven systems. Skilled in Python, JavaScript, Node.js, SQL and AWS, with project experience in cloud deployments, AI-powered applications, authentication, asynchronous workflows and developer tools.

EDUCATION
Indian Institute of Information Technology Nagpur | Bachelor of Technology in Electronics and Communication Engineering (Nov 2022 – Jun 2026)
Relevant Coursework: Data Structures and Algorithms, Object-Oriented Programming, Database Management Systems, Operating Systems, Computer Networks

TECHNICAL SKILLS
Programming: Java, Python, JavaScript, SQL
Backend: Node.js, Express.js, FastAPI, REST APIs, WebSockets, JWT, Microservices
Cloud / DevOps: AWS Lambda, EC2, API Gateway, S3, SQS, SNS, CloudWatch, Docker, Git, GitHub
Databases: MySQL, PostgreSQL, MongoDB, YugabyteDB, Redis, DynamoDB, Elasticsearch
AI / Developer Tools: OpenAI API, Google Gemini API, Groq LLM, LangChain, LangGraph, Qdrant, Tree-sitter, Postman

EXPERIENCE
KFintech | Data Engineer | Sep 2026 – Present | India
• Develop Python scripts and SQL queries to validate data pipelines and verify data accuracy across AWS-hosted datasets and YugabyteDB.
• Run source-to-target and record-level checks, investigate data mismatches, and work with data across cloud and database systems.

Synup | SDE Intern | Jan 2026 – Apr 2026 | Bengaluru, Karnataka, India
• Built a serverless microservices pipeline using AWS Lambda, MySQL and Elasticsearch for event-driven fan-out processing.
• Fixed a race condition by implementing transaction-safe MySQL updates across concurrent services to preserve data consistency.

BrandX | SDE Intern | Oct 2025 – Jan 2026 | Noida, India
• Developed a booking module using Node.js and MongoDB with atomic slot allocation and reservation workflows for concurrent requests.
• Restructured database queries and introduced compound indexes to improve API responsiveness under peak traffic.

PROJECTS
SikhoFlow – AI-Powered Coaching Management SaaS (React, Node.js, AWS, Google Gemini, WebSockets)
• Built a multi-tenant coaching platform with a financial ERP, role-based dashboards and workflows for learners, assessments and administration.
• Integrated Google Gemini for an AI virtual tutor and assessment generation; developed WebSocket-based real-time features and proctoring workflows.
• Designed a serverless AWS backend using Lambda, API Gateway and DynamoDB to support application services and cloud deployment.

SVR Logistics and E-Bilty Management System (Node.js, Express.js, REST APIs, JWT, Middleware Architecture)
• Developed a logistics management application with JWT-based role authentication, admin workflows and digital bilty generation.
• Designed REST APIs with middleware-based request validation, centralized error handling and structured backend workflows.

CodeSavant-AI – AI Code Review Platform (Node.js, React, Groq LLM, Auth0, Express.js)
• Built an AI code review platform that analyzes submissions across five programming languages and generates structured feedback.
• Implemented Auth0 authentication, API rate limiting and structured JSON response handling for reliable review workflows.

ACHIEVEMENTS
• LeetCode Knight with a contest rating of 2006; ranked in the top 2.44% globally and solved 400+ problems across data structures and algorithms.
• Built and deployed backend applications using Node.js, MongoDB, MySQL and AWS, applying API design and database fundamentals.
`.trim();

export const tracks = {
  "data-engineer": {
    id: "data-engineer",
    label: "Data Engineer",
    priority: 1,
    resumeLink: "https://drive.google.com/file/d/1Ps9Ep7HMULGcaufqfZLQvyjiqZlx_qUx/view?usp=drivesdk",
    headline: "Data Engineer | Python · SQL · AWS",
    signatureSubtitle: "Data Engineer (KFintech) · Python · SQL · AWS · IIIT Nagpur ('26)",
    summary:
      "Data Engineer with hands-on experience in Python, SQL and AWS, currently validating data pipelines across AWS-hosted datasets and YugabyteDB. Experienced in writing data-quality scripts, performing source-to-target checks, investigating data mismatches, and developing backend services and cloud-based processing workflows.",
    experience: dataEngineerExperience,
    projects: dataEngineerProjects,
    skills: dataEngineerSkills,
    rawResume: dataEngineerRawResume,
  },
  "sde-ai": {
    id: "sde-ai",
    label: "AI Software Engineer / SDE",
    priority: 2,
    resumeLink: "https://drive.google.com/file/d/1IhUVfNwxHoy2P57bA8Mz6DKMIPmOrhB9/view?usp=drivesdk",
    headline: "AI Software Engineer | Backend & Cloud",
    signatureSubtitle: "AI Software Engineer · Backend & Cloud · KFintech · IIIT Nagpur ('26)",
    summary:
      "AI Software Engineer with experience building backend services, REST APIs, serverless applications and database-driven systems. Skilled in Python, JavaScript, Node.js, SQL and AWS, with project experience in cloud deployments, AI-powered applications, authentication, asynchronous workflows and developer tools.",
    experience: sdeAiExperience,
    projects: sdeAiProjects,
    skills: sdeAiSkills,
    rawResume: sdeAiRawResume,
  },
};

export const profile = {
  ...sharedIdentity,
  primaryTrack: "data-engineer",
  headline: tracks["data-engineer"].headline,
  summary: tracks["data-engineer"].summary,
  experience: tracks["data-engineer"].experience,
  projects: tracks["data-engineer"].projects,
  skills: tracks["data-engineer"].skills,
  rawResume: tracks["data-engineer"].rawResume,
  tracks,
};

export default profile;
