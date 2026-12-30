/* ResumeHealth V2 — knowledge base: skills, target roles, learning resources and interview questions.
   Pure data + helpers. Consumed by v2/engine.js. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};

  /* ---------------- Skills: "Name|category|alias,alias,..." ---------------- */
  const SKILL_ROWS = [
    /* languages */
    'Java|language|core java,java 8,java 17,java 21', 'Python|language|python3', 'JavaScript|language|js,es6,ecmascript,javascript (es6)',
    'TypeScript|language|ts,typescript', 'C Programming|language|c language,c programming language', 'C++|language|cpp,c plus plus',
    'C#|language|csharp,c sharp', 'PHP|language|php7,php8', 'Kotlin|language|kotlin', 'Swift|language|swiftui', 'Go|language|golang',
    'R Programming|language|r language,rstudio', 'Dart|language|dart', 'Ruby|language|ruby on rails', 'Scala|language|scala', 'Bash|language|shell scripting,shell script,bash scripting',
    /* frontend */
    'HTML|frontend|html5', 'CSS|frontend|css3', 'React|frontend|react.js,reactjs,react js', 'Next.js|frontend|nextjs,next js', 'Vue.js|frontend|vue,vuejs,vue js',
    'Angular|frontend|angularjs,angular.js', 'Tailwind CSS|frontend|tailwind,tailwindcss', 'Bootstrap|frontend|bootstrap 5', 'Redux|frontend|redux toolkit',
    'jQuery|frontend|jquery', 'Sass|frontend|scss', 'Material UI|frontend|mui,material-ui', 'Webpack|frontend|webpack', 'Vite|frontend|vitejs',
    'Accessibility|frontend|a11y,wcag,web accessibility', 'Responsive Design|frontend|responsive web design,mobile-first,responsive layouts',
    /* backend */
    'Node.js|backend|nodejs,node js,node', 'Express.js|backend|expressjs,express js,express', 'Spring Boot|backend|springboot,spring framework,spring mvc',
    'Django|backend|django rest framework,drf', 'Flask|backend|flask api', 'FastAPI|backend|fast api', 'REST API|backend|restful api,rest apis,restful apis,restful services,rest api design',
    'GraphQL|backend|graphql api,apollo', 'Microservices|backend|microservice architecture,micro services', 'JWT|backend|json web token,json web tokens',
    '.NET|backend|dotnet,asp.net,asp.net core', 'Laravel|backend|laravel php', 'Hibernate|backend|hibernate orm,jpa', 'API Design|backend|api development',
    'System Design|backend|low level design,high level design,lld,hld,distributed systems', 'WebSockets|backend|websocket,socket.io',
    /* database */
    'SQL|database|structured query language,sql queries', 'MySQL|database|mysql database', 'PostgreSQL|database|postgres,postgresql database', 'MongoDB|database|mongo,mongodb atlas',
    'SQLite|database|sqlite3', 'Oracle|database|oracle database,pl/sql', 'Redis|database|redis cache', 'Supabase|database|supabase', 'Firebase|database|firestore,firebase auth',
    'Database Design|database|database management system,dbms,database management systems,erd,schema design', 'NoSQL|database|nosql databases', 'Stored Procedures|database|stored procedure,pl/sql',
    /* cs core */
    'Data Structures|core|data structure,dsa', 'Algorithms|core|algorithm,algorithm design', 'OOP|core|object oriented programming,object-oriented programming,oop concepts',
    'Operating Systems|core|operating system,os concepts', 'Computer Networks|core|computer network,networking,tcp/ip,http/https',
    /* data & AI */
    'Machine Learning|data|ml,machine-learning', 'Deep Learning|data|dl,neural networks,neural network', 'Data Analysis|data|data analytics,exploratory data analysis,eda',
    'Pandas|data|python pandas', 'NumPy|data|numpy', 'Matplotlib|data|matplotlib,seaborn', 'Scikit-learn|data|scikit learn,sklearn', 'TensorFlow|data|tensorflow,keras',
    'PyTorch|data|pytorch', 'NLP|data|natural language processing', 'Computer Vision|data|opencv,image processing', 'Power BI|data|powerbi,power-bi',
    'Tableau|data|tableau desktop', 'Excel|data|ms excel,microsoft excel,advanced excel,spreadsheets,google sheets', 'Statistics|data|statistical analysis,probability,statistical modeling',
    'Data Visualization|data|data visualisation,dashboards,data storytelling', 'ETL|data|extract transform load,data pipelines,data pipeline', 'Apache Spark|data|pyspark,spark',
    'Generative AI|data|genai,gen ai,llm,llms,large language models,rag', 'Prompt Engineering|data|prompt design', 'Big Data|data|hadoop,hive',
    'A/B Testing|data|a/b test,ab testing,experimentation',
    /* cloud & devops */
    'AWS|cloud|amazon web services,aws cloud,ec2,s3,lambda', 'Azure|cloud|microsoft azure,azure cloud', 'GCP|cloud|google cloud,google cloud platform',
    'Docker|cloud|docker containers,containerization,containerisation', 'Kubernetes|cloud|k8s', 'CI/CD|cloud|cicd,ci cd,continuous integration,continuous delivery,continuous deployment',
    'Jenkins|cloud|jenkins pipeline', 'GitHub Actions|cloud|github actions', 'Linux|cloud|unix,ubuntu,linux administration', 'Git|cloud|git version control',
    'GitHub|cloud|github,git hub', 'GitLab|cloud|gitlab ci', 'Terraform|cloud|infrastructure as code,iac', 'DevOps|cloud|devops practices', 'Serverless|cloud|serverless architecture,aws lambda',
    'Vercel|cloud|vercel deployment', 'Monitoring|cloud|grafana,prometheus,observability,logging', 'Nginx|cloud|nginx', 'Agile|business|agile methodology,agile development',
    /* mobile */
    'Flutter|mobile|flutter dart', 'React Native|mobile|react-native', 'Android|mobile|android development,android studio', 'iOS|mobile|ios development,swiftui',
    /* design */
    'Figma|design|figma design', 'Adobe XD|design|adobe xd', 'Photoshop|design|adobe photoshop', 'Illustrator|design|adobe illustrator', 'UI/UX|design|ui ux,ui/ux design,user experience,user interface,ux design,ui design,ux',
    'Wireframing|design|wireframes,wireframe', 'Prototyping|design|prototype,interactive prototypes', 'Canva|design|canva design', 'Design Systems|design|design system,component library',
    'Graphic Design|design|graphic designing,visual design', 'User Research|design|user interviews,usability testing,user testing',
    /* marketing */
    'SEO|marketing|search engine optimization,on-page seo,technical seo,keyword research', 'Google Analytics|marketing|ga4,google analytics 4', 'Google Ads|marketing|google adwords,sem,search engine marketing',
    'Social Media Marketing|marketing|smm,social media,social media management', 'Content Marketing|marketing|content strategy', 'Content Writing|marketing|content creation,blog writing,blogs',
    'Copywriting|marketing|copy writing,ad copy', 'Email Marketing|marketing|email campaigns,mailchimp', 'Digital Marketing|marketing|online marketing', 'Market Research|marketing|market analysis,competitor analysis',
    'Branding|marketing|brand strategy,brand management', 'Meta Ads|marketing|facebook ads,instagram ads,meta ads manager',
    /* business, finance, HR, support */
    'Business Analysis|business|business analyst,requirements analysis', 'Requirement Gathering|business|requirements gathering,requirement analysis,brd',
    'Scrum|business|scrum master,scrum framework', 'Jira|business|atlassian jira', 'Project Management|business|project planning,project coordinator', 'Microsoft Office|business|ms office,ms word,microsoft word,ms powerpoint,microsoft powerpoint,powerpoint',
    'Tally|business|tally erp,tally prime', 'Accounting|business|accounting principles,bookkeeping,accounts payable,accounts receivable', 'GST|business|goods and services tax,gst filing',
    'Taxation|business|income tax,tax', 'Financial Analysis|business|financial modeling,financial analysis,forecasting', 'Audit|business|auditing,internal audit', 'Payroll|business|payroll processing,salary processing',
    'Recruitment|business|talent acquisition,hiring,sourcing', 'Human Resources|business|hr,hr operations,hr management', 'Employee Relations|business|employee engagement,onboarding,hr policies',
    'Customer Service|business|customer support,customer care,client servicing', 'Sales|business|business development,inside sales', 'Lead Generation|business|prospecting,lead gen',
    'CRM|business|customer relationship management', 'Salesforce|business|salesforce crm', 'HubSpot|business|hubspot crm', 'Negotiation|business|negotiating',
    'Active Listening|soft|active listening,empathy,empathetic,patience',
    /* qa & security */
    'Manual Testing|qa|software testing,functional testing,test cases', 'Selenium|qa|selenium webdriver', 'Automation Testing|qa|test automation,automation test',
    'Cypress|qa|cypress.io', 'Playwright|qa|playwright testing', 'Jest|qa|jest testing', 'Unit Testing|qa|unit tests,junit,pytest', 'Postman|qa|postman api',
    'API Testing|qa|api test,rest api testing', 'Test Cases|qa|test case,test scenarios,test plans', 'Cybersecurity|security|information security,cyber security', 'Penetration Testing|security|pen testing,ethical hacking,vulnerability assessment',
    'OWASP|security|owasp top 10', 'Network Security|security|firewalls,security operations', 'SIEM|security|splunk,security information and event management',
    /* soft */
    'Communication|soft|verbal communication,written communication,communication skills', 'Leadership|soft|team leadership,leading teams', 'Teamwork|soft|team player,collaboration,cross-functional collaboration',
    'Problem Solving|soft|problem-solving,analytical thinking', 'Time Management|soft|time-management,prioritization', 'Adaptability|soft|flexibility,fast learner',
    'Critical Thinking|soft|critical-thinking,analytical skills', 'Public Speaking|soft|public speaking', 'Presentation Skills|soft|presentations,powerpoint presentations', 'Attention to Detail|soft|detail-oriented,detail oriented,detail orientation'
  ];

  const CATEGORY_LABELS = {
    language: 'Programming language', frontend: 'Frontend', backend: 'Backend', database: 'Databases', core: 'CS fundamentals',
    data: 'Data & AI', cloud: 'Cloud & DevOps', mobile: 'Mobile', design: 'Design', marketing: 'Marketing', business: 'Business & Finance',
    qa: 'Quality Assurance', security: 'Cybersecurity', soft: 'Soft skills'
  };

  const SKILLS = SKILL_ROWS.map(row => {
    const parts = row.split('|');
    const name = parts[0].trim();
    const cat = (parts[1] || 'soft').trim();
    const aliases = (parts[2] || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean).filter(a => a !== name.toLowerCase());
    return { name: name, cat: cat, aliases: aliases };
  });
  const SKILL_BY_NAME = {};
  SKILLS.forEach(s => { SKILL_BY_NAME[s.name.toLowerCase()] = s; });

  /* ---------------- Target roles ---------------- */
  const ROLES = [
    { id: 'frontend-developer', name: 'Frontend Developer', field: 'IT', icon: 'code', summary: 'Build responsive, accessible interfaces with modern JavaScript frameworks.',
      skills: ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Responsive Design', 'Git', 'GitHub', 'REST API', 'Tailwind CSS', 'Accessibility', 'Webpack'],
      bonus: ['Next.js', 'Redux', 'Jest', 'Figma', 'Vite', 'Cypress'] },
    { id: 'backend-developer', name: 'Backend Developer', field: 'IT', icon: 'code', summary: 'Design APIs, services and data models that power applications reliably.',
      skills: ['Node.js', 'Express.js', 'REST API', 'SQL', 'MongoDB', 'Database Design', 'Git', 'GitHub', 'JavaScript', 'JWT', 'API Design', 'Linux'],
      bonus: ['PostgreSQL', 'Docker', 'Redis', 'GraphQL', 'AWS', 'Jest', 'Microservices'] },
    { id: 'full-stack-developer', name: 'Full Stack Developer', field: 'IT', icon: 'layout', summary: 'Own features end to end, from the interface to the database and deployment.',
      skills: ['HTML', 'CSS', 'JavaScript', 'React', 'Node.js', 'Express.js', 'SQL', 'MongoDB', 'REST API', 'Git', 'GitHub', 'Responsive Design', 'TypeScript'],
      bonus: ['Next.js', 'PostgreSQL', 'Docker', 'AWS', 'Redux', 'Jest', 'GraphQL'] },
    { id: 'software-engineer', name: 'Software Engineer (SDE)', field: 'IT', icon: 'code', summary: 'Solve problems with strong CS fundamentals, clean code and solid engineering habits.',
      skills: ['Data Structures', 'Algorithms', 'OOP', 'Git', 'GitHub', 'SQL', 'JavaScript', 'Python', 'Problem Solving', 'Operating Systems', 'Computer Networks', 'Linux'],
      bonus: ['Java', 'Docker', 'AWS', 'Microservices', 'Unit Testing', 'Agile', 'System Design'] },
    { id: 'java-developer', name: 'Java Developer', field: 'IT', icon: 'code', summary: 'Build enterprise backends with Java, Spring Boot and relational databases.',
      skills: ['Java', 'OOP', 'Spring Boot', 'SQL', 'MySQL', 'REST API', 'Hibernate', 'Git', 'GitHub', 'Data Structures', 'Algorithms', 'Unit Testing'],
      bonus: ['Microservices', 'Docker', 'AWS', 'PostgreSQL', 'Jira', 'Agile', 'Redis'] },
    { id: 'python-developer', name: 'Python Developer', field: 'IT', icon: 'code', summary: 'Develop web services, automation and data tooling with Python.',
      skills: ['Python', 'OOP', 'Django', 'Flask', 'REST API', 'SQL', 'PostgreSQL', 'Git', 'GitHub', 'Data Structures', 'Algorithms', 'Linux'],
      bonus: ['FastAPI', 'Pandas', 'Docker', 'AWS', 'Redis', 'Unit Testing'] },
    { id: 'data-analyst', name: 'Data Analyst', field: 'IT', icon: 'trending', summary: 'Turn raw data into clear insights, dashboards and business decisions.',
      skills: ['SQL', 'Excel', 'Data Analysis', 'Statistics', 'Power BI', 'Tableau', 'Data Visualization', 'Python', 'Pandas', 'Problem Solving', 'Communication', 'Attention to Detail'],
      bonus: ['NumPy', 'Google Analytics', 'A/B Testing', 'ETL', 'Matplotlib', 'Critical Thinking'] },
    { id: 'data-scientist', name: 'Data Scientist', field: 'IT', icon: 'trending', summary: 'Combine statistics, programming and machine learning to answer real questions with data.',
      skills: ['Python', 'Statistics', 'Machine Learning', 'Pandas', 'NumPy', 'SQL', 'Data Analysis', 'Scikit-learn', 'Data Visualization', 'Matplotlib', 'Problem Solving', 'Communication'],
      bonus: ['Deep Learning', 'TensorFlow', 'PyTorch', 'NLP', 'Tableau', 'Power BI', 'A/B Testing', 'Big Data'] },
    { id: 'ml-engineer', name: 'Machine Learning Engineer', field: 'IT', icon: 'sparkles', summary: 'Build, evaluate and deploy machine learning models in production.',
      skills: ['Python', 'Machine Learning', 'Deep Learning', 'TensorFlow', 'PyTorch', 'NumPy', 'Pandas', 'SQL', 'Data Structures', 'Algorithms', 'Statistics', 'Linux'],
      bonus: ['Computer Vision', 'NLP', 'Generative AI', 'Docker', 'AWS', 'Scikit-learn', 'Git', 'Prompt Engineering'] },
    { id: 'mobile-developer', name: 'Mobile App Developer', field: 'IT', icon: 'code', summary: 'Create smooth cross-platform or native mobile experiences.',
      skills: ['Flutter', 'Dart', 'Android', 'Kotlin', 'React Native', 'REST API', 'Firebase', 'Git', 'GitHub', 'UI/UX', 'Problem Solving', 'OOP'],
      bonus: ['Swift', 'iOS', 'Java', 'SQL', 'Figma', 'Unit Testing'] },
    { id: 'devops-engineer', name: 'DevOps Engineer', field: 'IT', icon: 'gauge', summary: 'Automate builds, deployments and infrastructure so software ships safely and fast.',
      skills: ['Linux', 'Docker', 'Kubernetes', 'CI/CD', 'Jenkins', 'AWS', 'Git', 'GitHub Actions', 'Bash', 'Computer Networks', 'Terraform', 'Monitoring'],
      bonus: ['Azure', 'GCP', 'Python', 'Serverless', 'Nginx', 'Cybersecurity', 'DevOps'] },
    { id: 'cloud-engineer', name: 'Cloud Engineer', field: 'IT', icon: 'globe', summary: 'Design and operate secure, scalable cloud infrastructure.',
      skills: ['AWS', 'Azure', 'Linux', 'Computer Networks', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'Git', 'Monitoring', 'Serverless', 'Cybersecurity'],
      bonus: ['GCP', 'Python', 'Bash', 'Jenkins', 'DevOps', 'SQL'] },
    { id: 'qa-engineer', name: 'QA / Test Engineer', field: 'IT', icon: 'shield', summary: 'Protect product quality with thoughtful test plans, automation and clear bug reports.',
      skills: ['Manual Testing', 'Test Cases', 'Selenium', 'Automation Testing', 'API Testing', 'Postman', 'SQL', 'Jira', 'Agile', 'Attention to Detail', 'Communication', 'Problem Solving'],
      bonus: ['Cypress', 'Playwright', 'Jest', 'Unit Testing', 'Java', 'Python', 'Git', 'CI/CD'] },
    { id: 'ui-ux-designer', name: 'UI/UX Designer', field: 'IT', icon: 'layout', summary: 'Design usable, accessible and beautiful digital products.',
      skills: ['Figma', 'UI/UX', 'Wireframing', 'Prototyping', 'Design Systems', 'User Research', 'Adobe XD', 'Communication', 'Problem Solving', 'Attention to Detail', 'Accessibility', 'Presentation Skills'],
      bonus: ['Photoshop', 'Illustrator', 'Canva', 'HTML', 'CSS', 'Graphic Design'] },
    { id: 'digital-marketer', name: 'Digital Marketing Specialist', field: 'Non-IT', icon: 'trending', summary: 'Grow audiences and revenue through search, content, social and paid campaigns.',
      skills: ['Digital Marketing', 'SEO', 'Google Analytics', 'Google Ads', 'Social Media Marketing', 'Content Marketing', 'Email Marketing', 'Copywriting', 'Branding', 'Market Research', 'Communication', 'Data Analysis'],
      bonus: ['Meta Ads', 'Content Writing', 'Canva', 'CRM', 'HubSpot', 'A/B Testing', 'Excel'] },
    { id: 'business-analyst', name: 'Business Analyst', field: 'Non-IT', icon: 'target', summary: 'Bridge business goals and technology with clear requirements and data.',
      skills: ['Business Analysis', 'Requirement Gathering', 'SQL', 'Excel', 'Data Analysis', 'Communication', 'Problem Solving', 'Agile', 'Jira', 'Project Management', 'Presentation Skills', 'Critical Thinking'],
      bonus: ['Power BI', 'Tableau', 'Scrum', 'CRM', 'Salesforce', 'Statistics'] },
    { id: 'hr-executive', name: 'HR Executive', field: 'Non-IT', icon: 'user', summary: 'Support hiring, onboarding and employee experience.',
      skills: ['Recruitment', 'Human Resources', 'Communication', 'Leadership', 'Negotiation', 'Microsoft Office', 'Excel', 'Time Management', 'Problem Solving', 'Adaptability', 'Teamwork', 'Attention to Detail'],
      bonus: ['Employee Relations', 'Payroll', 'Tally', 'Presentation Skills'] },
    { id: 'accountant', name: 'Accountant / Finance', field: 'Non-IT', icon: 'gauge', summary: 'Maintain accurate books, tax filings and financial reports.',
      skills: ['Accounting', 'Tally', 'Excel', 'GST', 'Taxation', 'Financial Analysis', 'Audit', 'Microsoft Office', 'Attention to Detail', 'Time Management', 'Critical Thinking', 'Communication'],
      bonus: ['Payroll', 'SQL', 'Power BI', 'Data Analysis'] },
    { id: 'customer-support', name: 'Customer Support Executive', field: 'Non-IT', icon: 'user', summary: 'Resolve customer issues with empathy, clarity and speed.',
      skills: ['Customer Service', 'Communication', 'Problem Solving', 'Active Listening', 'Time Management', 'Adaptability', 'Teamwork', 'Microsoft Office', 'CRM', 'Attention to Detail', 'Critical Thinking', 'Salesforce'],
      bonus: ['HubSpot', 'Negotiation', 'Excel', 'Sales', 'Lead Generation', 'Content Writing'] },
    { id: 'cybersecurity-analyst', name: 'Cybersecurity Analyst', field: 'IT', icon: 'shield', summary: 'Find and fix security weaknesses before attackers do.',
      skills: ['Cybersecurity', 'Network Security', 'Linux', 'OWASP', 'Penetration Testing', 'SIEM', 'Computer Networks', 'Operating Systems', 'Problem Solving', 'Attention to Detail', 'Critical Thinking', 'Communication'],
      bonus: ['Python', 'Bash', 'AWS', 'Docker', 'Kubernetes', 'SQL', 'Git'] }
  ];
  const ROLE_BY_ID = {};
  ROLES.forEach(r => { ROLE_BY_ID[r.id] = r; });

  /* ---------------- Learning resources (real, free-first links) ---------------- */
  const R = (title, url) => ({ title: title, url: url });
  const RESOURCES = {
    'JavaScript': [R('MDN — JavaScript Guide', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide'), R('javascript.info — The Modern JavaScript Tutorial', 'https://javascript.info/'), R('freeCodeCamp — JavaScript Algorithms & Data Structures', 'https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures/')],
    'HTML': [R('MDN — HTML Guide', 'https://developer.mozilla.org/en-US/docs/Web/HTML'), R('freeCodeCamp — Responsive Web Design', 'https://www.freecodecamp.org/learn/2022/responsive-web-design/')],
    'CSS': [R('MDN — CSS Guide', 'https://developer.mozilla.org/en-US/docs/Web/CSS'), R('CSS-Tricks', 'https://css-tricks.com/'), R('Flexbox Froggy (practice)', 'https://flexboxfroggy.com/')],
    'React': [R('React — official Learn docs', 'https://react.dev/learn'), R('Full Stack Open (free, university-grade)', 'https://fullstackopen.com/en/'), R('roadmap.sh — React', 'https://roadmap.sh/react')],
    'TypeScript': [R('TypeScript Handbook', 'https://www.typescriptlang.org/docs/handbook/intro.html')],
    'Next.js': [R('Next.js Learn course', 'https://nextjs.org/learn')],
    'Node.js': [R('Node.js — official Learn', 'https://nodejs.org/en/learn'), R('Full Stack Open — Node & Express', 'https://fullstackopen.com/en/')],
    'Express.js': [R('Express — Getting Started', 'https://expressjs.com/en/starter/installing.html')],
    'Python': [R('Python — official Tutorial', 'https://docs.python.org/3/tutorial/'), R('freeCodeCamp — Scientific Computing with Python', 'https://www.freecodecamp.org/learn/scientific-computing-with-python/')],
    'Java': [R('dev.java — Learn Java', 'https://dev.java/learn/'), R('W3Schools — Java Tutorial', 'https://www.w3schools.com/java/')],
    'Spring Boot': [R('Spring — official Guides', 'https://spring.io/guides')],
    'Django': [R('Django — official Tutorial', 'https://docs.djangoproject.com/en/stable/intro/tutorial01/')],
    'Flask': [R('Flask — official Tutorial', 'https://flask.palletsprojects.com/en/stable/tutorial/')],
    'SQL': [R('SQLBolt — interactive SQL lessons', 'https://sqlbolt.com/'), R('PostgreSQL Exercises', 'https://pgexercises.com/'), R('W3Schools — SQL Tutorial', 'https://www.w3schools.com/sql/')],
    'MySQL': [R('MySQL 8.0 Reference Manual — Tutorial', 'https://dev.mysql.com/doc/refman/8.0/en/tutorial.html')],
    'PostgreSQL': [R('PostgreSQL — official Tutorial', 'https://www.postgresql.org/docs/current/tutorial.html')],
    'MongoDB': [R('MongoDB — official Tutorials', 'https://www.mongodb.com/docs/manual/tutorial/')],
    'Data Structures': [R('GeeksforGeeks — Data Structures', 'https://www.geeksforgeeks.org/data-structures/'), R('NeetCode Roadmap', 'https://neetcode.io/roadmap'), R('LeetCode Explore', 'https://leetcode.com/explore/')],
    'Algorithms': [R('GeeksforGeeks — Algorithms', 'https://www.geeksforgeeks.org/fundamentals-of-algorithms/'), R('NeetCode Roadmap', 'https://neetcode.io/roadmap')],
    'OOP': [R('GeeksforGeeks — Object Oriented Programming', 'https://www.geeksforgeeks.org/object-oriented-programming-oops-concept-in-java/')],
    'Operating Systems': [R('GeeksforGeeks — Operating Systems', 'https://www.geeksforgeeks.org/operating-systems/')],
    'Computer Networks': [R('GeeksforGeeks — Computer Network Tutorials', 'https://www.geeksforgeeks.org/computer-network-tutorials/')],
    'Database Design': [R('GeeksforGeeks — DBMS Tutorial', 'https://www.geeksforgeeks.org/dbms/'), R('SQLBolt', 'https://sqlbolt.com/')],
    'Git': [R('Pro Git (free book)', 'https://git-scm.com/book/en/v2')],
    'GitHub': [R('GitHub Docs — Get started', 'https://docs.github.com/en/get-started')],
    'Docker': [R('Docker — Get started', 'https://docs.docker.com/get-started/')],
    'Kubernetes': [R('Kubernetes — official Tutorials', 'https://kubernetes.io/docs/tutorials/')],
    'AWS': [R('AWS Skill Builder (free courses)', 'https://skillbuilder.aws/'), R('AWS Documentation', 'https://docs.aws.amazon.com/')],
    'Azure': [R('Microsoft Learn — Azure', 'https://learn.microsoft.com/en-us/azure/')],
    'GCP': [R('Google Cloud Training', 'https://cloud.google.com/learn/training')],
    'Linux': [R('Linux Journey', 'https://linuxjourney.com/')],
    'CI/CD': [R('Atlassian — CI/CD explained', 'https://www.atlassian.com/continuous-delivery/principles/continuous-integration-vs-delivery-vs-deployment')],
    'Terraform': [R('HashiCorp — Terraform Tutorials', 'https://developer.hashicorp.com/terraform/tutorials')],
    'Machine Learning': [R('scikit-learn User Guide', 'https://scikit-learn.org/stable/user_guide.html'), R('Kaggle Learn — Intro to Machine Learning', 'https://www.kaggle.com/learn/intro-to-machine-learning')],
    'Deep Learning': [R('PyTorch Tutorials', 'https://pytorch.org/tutorials/'), R('DeepLearning.AI Courses', 'https://www.deeplearning.ai/courses/')],
    'Data Analysis': [R('Kaggle Learn', 'https://www.kaggle.com/learn')],
    'Pandas': [R('Pandas — User Guide', 'https://pandas.pydata.org/docs/user_guide/')],
    'NumPy': [R('NumPy — Learn', 'https://numpy.org/learn/')],
    'Power BI': [R('Microsoft Learn — Power BI', 'https://learn.microsoft.com/en-us/power-bi/')],
    'Tableau': [R('Tableau — Free Training Videos', 'https://www.tableau.com/learn/training')],
    'Excel': [R('Microsoft Excel help & learning', 'https://support.microsoft.com/en-us/excel')],
    'Statistics': [R('Khan Academy — Statistics & Probability', 'https://www.khanacademy.org/math/statistics-probability')],
    'Scikit-learn': [R('scikit-learn User Guide', 'https://scikit-learn.org/stable/user_guide.html')],
    'TensorFlow': [R('TensorFlow — Tutorials', 'https://www.tensorflow.org/tutorials')],
    'Generative AI': [R('Google — Generative AI Learning Path', 'https://www.cloudskillsboost.google/paths/118')],
    'Figma': [R('Figma Help Center', 'https://help.figma.com/hc/en-us'), R('Figma Resource Library', 'https://www.figma.com/resource-library/')],
    'UI/UX': [R('Interaction Design Foundation — Literature', 'https://www.interaction-design.org/literature'), R('Nielsen Norman Group — Articles', 'https://www.nngroup.com/articles/')],
    'User Research': [R('Nielsen Norman Group — User Research', 'https://www.nngroup.com/topic/user-research/')],
    'SEO': [R('Google Search Central — SEO Starter Guide', 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide'), R('Moz — Beginner’s Guide to SEO', 'https://moz.com/beginners-guide-to-seo')],
    'Digital Marketing': [R('Google Skillshop', 'https://skillshop.withgoogle.com/'), R('Google Digital Garage', 'https://learndigital.withgoogle.com/digitalgarage')],
    'Google Analytics': [R('Google Skillshop — Analytics', 'https://skillshop.withgoogle.com/')],
    'Agile': [R('Atlassian — Agile coach', 'https://www.atlassian.com/agile')],
    'Scrum': [R('The Scrum Guide (official)', 'https://scrumguides.org/')],
    'Jira': [R('Atlassian — Jira Software Cloud docs', 'https://support.atlassian.com/jira-software-cloud/')],
    'Business Analysis': [R('IIBA — Business Analysis Body of Knowledge', 'https://www.iiba.org/business-analysis-body-of-knowledge/')],
    'Accounting': [R('AccountingCoach — free courses', 'https://www.accountingcoach.com/'), R('Investopedia — Dictionary', 'https://www.investopedia.com/')],
    'Manual Testing': [R('Guru99 — Software Testing', 'https://www.guru99.com/software-testing.html')],
    'Selenium': [R('Selenium — Documentation', 'https://www.selenium.dev/documentation/')],
    'Postman': [R('Postman — Learning Center', 'https://learning.postman.com/docs/getting-started/introduction/')],
    'Cybersecurity': [R('TryHackMe (hands-on labs)', 'https://tryhackme.com/'), R('OWASP Top 10', 'https://owasp.org/www-project-top-ten/')],
    'OWASP': [R('OWASP Top 10', 'https://owasp.org/www-project-top-ten/')],
    'Flutter': [R('Flutter — official Learn', 'https://docs.flutter.dev/get-started/learn-flutter')],
    'Android': [R('Android Developers — Courses', 'https://developer.android.com/courses')],
    'Communication': [R('MindTools — Communication Skills', 'https://www.mindtools.com/'), R('Coursera — Improving Communication Skills', 'https://www.coursera.org/learn/wharton-communication-skills')],
    'Leadership': [R('MindTools — Leadership Skills', 'https://www.mindtools.com/')],
    'Problem Solving': [R('MindTools — Problem Solving', 'https://www.mindtools.com/')],
    'Time Management': [R('MindTools — Time Management', 'https://www.mindtools.com/')],
    'Presentation Skills': [R('MindTools — Presentation Skills', 'https://www.mindtools.com/')]
  };
  const CATEGORY_RESOURCES = {
    language: [R('freeCodeCamp — Learn to Code', 'https://www.freecodecamp.org/learn/'), R('roadmap.sh — Developer Roadmaps', 'https://roadmap.sh/')],
    frontend: [R('MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Learn'), R('freeCodeCamp — Responsive Web Design', 'https://www.freecodecamp.org/learn/2022/responsive-web-design/'), R('roadmap.sh — Frontend', 'https://roadmap.sh/frontend')],
    backend: [R('roadmap.sh — Backend', 'https://roadmap.sh/backend'), R('Full Stack Open', 'https://fullstackopen.com/en/')],
    database: [R('SQLBolt', 'https://sqlbolt.com/'), R('roadmap.sh — SQL', 'https://roadmap.sh/sql')],
    core: [R('GeeksforGeeks — CS Fundamentals', 'https://www.geeksforgeeks.org/'), R('NeetCode Roadmap', 'https://neetcode.io/roadmap')],
    data: [R('Kaggle Learn', 'https://www.kaggle.com/learn'), R('roadmap.sh — AI/Data Scientist', 'https://roadmap.sh/ai-data-scientist')],
    cloud: [R('roadmap.sh — DevOps', 'https://roadmap.sh/devops'), R('freeCodeCamp — DevOps', 'https://www.freecodecamp.org/news/tag/devops/')],
    mobile: [R('roadmap.sh — Android', 'https://roadmap.sh/android'), R('roadmap.sh — Flutter', 'https://roadmap.sh/flutter')],
    design: [R('Figma Resource Library', 'https://www.figma.com/resource-library/'), R('Interaction Design Foundation', 'https://www.interaction-design.org/literature')],
    marketing: [R('Google Digital Garage', 'https://learndigital.withgoogle.com/digitalgarage'), R('HubSpot Academy', 'https://academy.hubspot.com/')],
    business: [R('MindTools', 'https://www.mindtools.com/'), R('Investopedia', 'https://www.investopedia.com/')],
    qa: [R('Guru99 — Software Testing', 'https://www.guru99.com/software-testing.html'), R('Ministry of Testing', 'https://www.ministryoftesting.com/')],
    security: [R('TryHackMe', 'https://tryhackme.com/'), R('OWASP', 'https://owasp.org/')],
    soft: [R('MindTools — Career Skills', 'https://www.mindtools.com/'), R('Coursera — Job Skills', 'https://www.coursera.org/')]
  };

  /* ---------------- Interview questions ---------------- */
  const HR_QUESTIONS = [
    { id: 'hr-1', q: 'Tell me about yourself.', keywords: ['experience', 'skills', 'project', 'education', 'role'], answer: 'Use present → past → future. Start with who you are professionally, give 2–3 relevant achievements with numbers, then explain why this role is the logical next step. Keep it under 90 seconds.' },
    { id: 'hr-2', q: 'What are your greatest strengths?', keywords: ['strength', 'example', 'result', 'skill', 'project'], answer: 'Pick 2–3 strengths that the job description actually asks for, and prove each with a short example that ends in a result.' },
    { id: 'hr-3', q: 'What is your biggest weakness, and how are you working on it?', keywords: ['weakness', 'improve', 'action', 'learn', 'example'], answer: 'Choose a real (but non-fatal) weakness, then spend most of the answer on the concrete steps you are taking and the progress you have made.' },
    { id: 'hr-4', q: 'Why do you want to work for this company?', keywords: ['company', 'product', 'role', 'mission', 'research', 'value'], answer: 'Show you researched them: mention their product, customers or mission, connect it to your skills, and say what you want to contribute in this specific role.' },
    { id: 'hr-5', q: 'Why should we hire you?', keywords: ['skill', 'experience', 'value', 'fit', 'contribute', 'result'], answer: 'Summarise the top 2–3 requirements of the role and match each one to evidence from your experience. End with the value you will add in the first 90 days.' },
    { id: 'hr-6', q: 'Where do you see yourself in five years?', keywords: ['growth', 'responsibility', 'learning', 'goal', 'role'], answer: 'Show ambition that fits the company: growing in responsibility, deepening expertise and mentoring others — not a plan to leave.' },
    { id: 'hr-7', q: 'Describe a challenging situation you faced and how you handled it.', keywords: ['situation', 'task', 'action', 'result', 'challenge', 'learn'], answer: 'Use STAR: Situation, Task, Action, Result. Keep the focus on what you personally did and finish with a measurable result and what you learned.' },
    { id: 'hr-8', q: 'Tell me about a time you worked in a team and handled a disagreement.', keywords: ['team', 'conflict', 'listen', 'resolution', 'result', 'communication'], answer: 'Describe the disagreement neutrally, show that you listened to the other view, explain how you found a workable solution, and state the outcome.' },
    { id: 'hr-9', q: 'How do you manage tight deadlines or pressure?', keywords: ['prioritize', 'plan', 'deadline', 'communicate', 'result', 'time'], answer: 'Explain your system: prioritising by impact, breaking work into smaller steps, communicating early about risks, and a quick example of delivering under pressure.' },
    { id: 'hr-10', q: 'What are your salary expectations?', keywords: ['research', 'range', 'market', 'value', 'flexible', 'role'], answer: 'Anchor on research: give a reasonable range for the role and location, say you are flexible for the right opportunity, and ask about the full compensation package.' },
    { id: 'hr-11', q: 'Do you have any questions for us?', keywords: ['team', 'role', 'success', 'growth', 'process', 'expectations'], answer: 'Always say yes. Ask about what success looks like in the first 6 months, how the team is structured, and how performance is reviewed.' }
  ];

  const TECH_QUESTIONS = {
    'Java': [
      { q: 'What is the difference between JDK, JRE and JVM?', level: 'Beginner', keywords: ['jdk', 'jre', 'jvm', 'bytecode', 'platform', 'compiler'], answer: 'JDK is the development kit (compiler and tools plus JRE). JRE is the runtime environment that runs the program. JVM executes compiled bytecode and makes Java platform-independent.' },
      { q: 'Explain the four OOP principles in Java with examples.', level: 'Beginner', keywords: ['encapsulation', 'inheritance', 'polymorphism', 'abstraction', 'class', 'example'], answer: 'Encapsulation wraps data and methods in a class with private fields; inheritance lets a child class reuse a parent; polymorphism lets one interface behave differently (overloading/overriding); abstraction hides details behind abstract classes or interfaces.' },
      { q: 'What is the difference between == and equals() in Java?', level: 'Intermediate', keywords: ['reference', 'value', 'equals', 'string', 'override', 'memory'], answer: '== compares references for objects (or values for primitives). equals() compares logical content and can be overridden — String and wrapper classes override it.' },
      { q: 'Difference between an abstract class and an interface in Java?', level: 'Intermediate', keywords: ['abstract', 'interface', 'inherit', 'multiple', 'default', 'constructor'], answer: 'A class extends one abstract class and can implement many interfaces. Abstract classes can hold state and constructors; interfaces define a contract and can have default/static methods since Java 8.' },
      { q: 'Difference between ArrayList and LinkedList?', level: 'Intermediate', keywords: ['array', 'linked', 'index', 'memory', 'insert', 'performance'], answer: 'ArrayList is backed by a resizable array: fast random access, slower middle inserts. LinkedList uses nodes with links: fast inserts/removals at known positions, slower indexing and more memory per element.' },
      { q: 'How does exception handling work in Java?', level: 'Intermediate', keywords: ['try', 'catch', 'finally', 'throw', 'throws', 'checked', 'unchecked'], answer: 'try wraps risky code, catch handles specific exceptions, finally always runs. Checked exceptions must be declared or caught; unchecked (runtime) exceptions are programming errors. Use try-with-resources to close resources automatically.' }
    ],
    'Python': [
      { q: 'What is the difference between a list and a tuple in Python?', level: 'Beginner', keywords: ['mutable', 'immutable', 'list', 'tuple', 'memory', 'hashable'], answer: 'Lists are mutable (can be changed) and use square brackets; tuples are immutable and use parentheses, so they are hashable and can be dictionary keys.' },
      { q: 'Explain list comprehensions with an example.', level: 'Beginner', keywords: ['list', 'comprehension', 'for', 'if', 'condition', 'example'], answer: 'A list comprehension builds a list in one line, e.g. [x*x for x in range(10) if x % 2 == 0]. It is faster and more readable than an append loop.' },
      { q: 'What is the difference between shallow copy and deep copy?', level: 'Intermediate', keywords: ['shallow', 'deep', 'copy', 'nested', 'reference', 'mutable'], answer: 'A shallow copy creates a new outer container but shares the nested objects. A deep copy (copy.deepcopy) recursively copies nested objects so changes do not affect the original.' },
      { q: 'How do *args and **kwargs work?', level: 'Intermediate', keywords: ['args', 'kwargs', 'positional', 'keyword', 'function', 'variable'], answer: '*args collects extra positional arguments as a tuple; **kwargs collects extra keyword arguments as a dictionary, letting a function accept a flexible number of inputs.' },
      { q: 'What are generators and why are they useful?', level: 'Intermediate', keywords: ['yield', 'generator', 'memory', 'lazy', 'iterator', 'next'], answer: 'A generator is a function that uses yield and produces values lazily one at a time. It saves memory on large data and keeps state between calls.' },
      { q: 'Difference between a list and a dictionary?', level: 'Beginner', keywords: ['ordered', 'key', 'value', 'index', 'lookup', 'hash'], answer: 'A list stores an ordered sequence accessed by integer index. A dictionary stores key–value pairs with average O(1) lookup by key.' }
    ],
    'SQL': [
      { q: 'What is the difference between INNER JOIN and LEFT JOIN?', level: 'Beginner', keywords: ['inner', 'left', 'match', 'null', 'rows', 'join'], answer: 'INNER JOIN returns only rows that match in both tables. LEFT JOIN returns every row from the left table plus matches from the right, with NULLs where there is no match.' },
      { q: 'What is the difference between WHERE and HAVING?', level: 'Beginner', keywords: ['where', 'having', 'group by', 'aggregate', 'filter', 'rows'], answer: 'WHERE filters individual rows before grouping. HAVING filters groups after GROUP BY and can use aggregate functions like COUNT() or SUM().' },
      { q: 'Primary key vs unique key?', level: 'Beginner', keywords: ['primary', 'unique', 'null', 'index', 'uniqueness', 'one'], answer: 'A primary key uniquely identifies each row, cannot be NULL and a table has only one. A unique key also enforces uniqueness but allows NULL (once) and a table can have several.' },
      { q: 'What are indexes and when should you use them?', level: 'Intermediate', keywords: ['index', 'read', 'write', 'speed', 'column', 'btree'], answer: 'Indexes speed up reads on filtered or joined columns (usually B-trees) at the cost of slower writes and extra storage. Add them on columns used in WHERE, JOIN and ORDER BY.' },
      { q: 'Write a query to find the second highest salary from an Employee table.', level: 'Intermediate', keywords: ['select', 'distinct', 'order by', 'limit', 'offset', 'desc', 'subquery'], answer: 'SELECT DISTINCT salary FROM Employee ORDER BY salary DESC LIMIT 1 OFFSET 1; — or use MAX(salary) WHERE salary < (SELECT MAX(salary) FROM Employee).' },
      { q: 'Difference between DELETE, TRUNCATE and DROP?', level: 'Beginner', keywords: ['delete', 'truncate', 'drop', 'where', 'rollback', 'structure'], answer: 'DELETE removes selected rows (supports WHERE and can be rolled back). TRUNCATE removes all rows quickly and resets identity but keeps the table. DROP removes the table structure entirely.' }
    ],
    'HTML': [
      { q: 'What is semantic HTML and why does it matter?', level: 'Beginner', keywords: ['semantic', 'header', 'nav', 'main', 'section', 'accessibility', 'seo'], answer: 'Semantic HTML uses tags that describe meaning (header, nav, main, article, section, footer). It improves accessibility for screen readers, SEO and code readability.' },
      { q: 'Difference between id and class attributes?', level: 'Beginner', keywords: ['id', 'class', 'unique', 'multiple', 'css', 'javascript'], answer: 'An id must be unique on the page and is used for one element. A class can be reused on many elements and is the main hook for CSS styling.' },
      { q: 'Block-level vs inline elements?', level: 'Beginner', keywords: ['block', 'inline', 'width', 'new line', 'span', 'div'], answer: 'Block elements (div, p, section) start on a new line and take full available width. Inline elements (span, a, strong) flow within text and only take the space they need.' },
      { q: 'What are HTML5 form validation attributes?', level: 'Beginner', keywords: ['required', 'type', 'email', 'pattern', 'minlength', 'validation'], answer: 'Attributes like required, type="email", pattern, minlength and maxlength give built-in browser validation before submission — always pair them with server-side validation too.' },
      { q: 'Why is alt text on images important?', level: 'Beginner', keywords: ['alt', 'accessibility', 'screen reader', 'image', 'seo', 'description'], answer: 'Alt text describes an image for screen-reader users and shows if the image fails to load. It also helps search engines understand the image. Use empty alt for purely decorative images.' }
    ],
    'CSS': [
      { q: 'Explain the CSS box model.', level: 'Beginner', keywords: ['margin', 'border', 'padding', 'content', 'box-sizing', 'width'], answer: 'Every element is a box made of content, padding, border and margin (from inside out). box-sizing: border-box makes width include padding and border, which simplifies layouts.' },
      { q: 'Difference between Flexbox and CSS Grid?', level: 'Beginner', keywords: ['flexbox', 'grid', 'one-dimensional', 'two-dimensional', 'layout', 'rows', 'columns'], answer: 'Flexbox is one-dimensional (a row or a column) and great for aligning items. CSS Grid is two-dimensional and designed for full page or component layouts with rows and columns.' },
      { q: 'What is CSS specificity and how is it calculated?', level: 'Intermediate', keywords: ['specificity', 'inline', 'id', 'class', 'element', 'important'], answer: 'Specificity ranks selectors: inline styles beat IDs, IDs beat classes/attributes/pseudo-classes, which beat elements. !important overrides normal rules but should be avoided.' },
      { q: 'Difference between relative, absolute, fixed and sticky positioning?', level: 'Intermediate', keywords: ['relative', 'absolute', 'fixed', 'sticky', 'viewport', 'containing block'], answer: 'relative offsets from its normal position; absolute is placed relative to the nearest positioned ancestor; fixed is relative to the viewport; sticky toggles between relative and fixed while scrolling within its container.' },
      { q: 'How do media queries make a site responsive?', level: 'Beginner', keywords: ['media', 'breakpoint', 'responsive', 'viewport', 'flexible', 'min-width', 'max-width'], answer: 'A media query applies CSS only when conditions match, e.g. @media (max-width: 768px). Combine with fluid widths, flexible images and a viewport meta tag to adapt across screen sizes.' },
      { q: 'Difference between em, rem, px and %?', level: 'Beginner', keywords: ['em', 'rem', 'px', 'relative', 'font-size', 'root'], answer: 'px is fixed. em is relative to the element’s (or parent’s) font size. rem is relative to the root font size. % is relative to the parent’s dimension. rem is usually best for accessible typography.' }
    ],
    'JavaScript': [
      { q: 'What is the difference between var, let and const?', level: 'Beginner', keywords: ['var', 'let', 'const', 'scope', 'hoisting', 'reassign', 'block'], answer: 'var is function-scoped and hoisted; let and const are block-scoped. let can be reassigned; const cannot be reassigned (though object contents can still change).' },
      { q: 'Explain closures with an example.', level: 'Intermediate', keywords: ['closure', 'function', 'scope', 'outer', 'private', 'return'], answer: 'A closure is a function that keeps access to variables from its outer scope even after the outer function returns, e.g. a counter function returning a function that increments a private variable.' },
      { q: 'What is the difference between == and ===?', level: 'Beginner', keywords: ['coercion', 'strict', 'type', 'equality', 'comparison'], answer: '== compares after type coercion (so "5" == 5 is true). === is strict equality: values must have the same type and value. Prefer ===.' },
      { q: 'Explain event delegation.', level: 'Intermediate', keywords: ['event', 'bubbling', 'parent', 'listener', 'delegation', 'target'], answer: 'Instead of adding listeners to every child, attach one listener to a common parent and check event.target. It uses event bubbling, improves performance and works for dynamically added elements.' },
      { q: 'Difference between Promises and async/await?', level: 'Intermediate', keywords: ['promise', 'async', 'await', 'asynchronous', 'error', 'try', 'then'], answer: 'A Promise represents a future value with then/catch/finally. async/await is syntax over promises that lets you write asynchronous code like synchronous code using try/catch.' },
      { q: 'Difference between localStorage, sessionStorage and cookies?', level: 'Beginner', keywords: ['localstorage', 'sessionstorage', 'cookie', 'persistence', 'expiry', 'size'], answer: 'localStorage persists until cleared (~5–10 MB); sessionStorage lasts for the tab session; cookies are small (about 4 KB each) and are sent with every HTTP request, with optional expiry.' }
    ],
    'React': [
      { q: 'What are React hooks? Explain useState and useEffect.', level: 'Beginner', keywords: ['hook', 'usestate', 'useeffect', 'state', 'side effect', 'render', 'function'], answer: 'Hooks let function components use state and lifecycle features. useState stores local state and triggers a re-render. useEffect runs side effects (data fetching, subscriptions) after render, optionally with a cleanup function.' },
      { q: 'What is the difference between props and state?', level: 'Beginner', keywords: ['props', 'state', 'immutable', 'parent', 're-render', 'read-only'], answer: 'Props are read-only data passed from a parent to a child. State is data owned by a component that can change via its setter and causes a re-render.' },
      { q: 'What is the virtual DOM and how does reconciliation work?', level: 'Intermediate', keywords: ['virtual dom', 'diff', 'reconcile', 'render', 'performance', 'tree'], answer: 'React keeps a lightweight tree of the UI in memory. On state change it builds a new tree, diffs it with the previous one and updates only the changed parts of the real DOM.' },
      { q: 'What is the dependency array in useEffect?', level: 'Intermediate', keywords: ['dependency', 'array', 'effect', 're-run', 'cleanup', 'empty'], answer: 'The dependency array controls when the effect re-runs. Empty [] runs once on mount; values in the array re-run the effect when they change; no array runs after every render.' },
      { q: 'Controlled vs uncontrolled components?', level: 'Intermediate', keywords: ['controlled', 'uncontrolled', 'value', 'onchange', 'state', 'ref'], answer: 'Controlled inputs get their value from React state and update through onChange. Uncontrolled inputs keep their value in the DOM and are read with a ref.' },
      { q: 'Why do lists in React need keys?', level: 'Intermediate', keywords: ['key', 'list', 'identity', 're-render', 'stable', 'index'], answer: 'Keys give list items a stable identity so React can match elements between renders and update only what changed. Avoid array indexes when the list can reorder.' }
    ],
    'DBMS': [
      { q: 'What is normalization? Explain 1NF, 2NF and 3NF.', level: 'Intermediate', keywords: ['normalization', '1nf', '2nf', '3nf', 'redundancy', 'dependency', 'atomic'], answer: 'Normalization organises tables to reduce redundancy. 1NF: atomic values, no repeating groups. 2NF: 1NF plus no partial dependency on part of a composite key. 3NF: 2NF plus no transitive dependency on non-key columns.' },
      { q: 'Difference between DBMS and RDBMS?', level: 'Beginner', keywords: ['dbms', 'rdbms', 'relation', 'table', 'constraint', 'rows'], answer: 'A DBMS stores data (e.g. hierarchical or network). An RDBMS stores data in related tables with rows and columns and enforces constraints like primary and foreign keys.' },
      { q: 'Explain ACID properties with an example.', level: 'Intermediate', keywords: ['atomicity', 'consistency', 'isolation', 'durability', 'transaction', 'example'], answer: 'A transaction is Atomic (all or nothing), Consistent (valid state to valid state), Isolated (concurrent transactions do not interfere) and Durable (committed changes survive crashes) — like a bank transfer that must debit and credit together.' },
      { q: 'Clustered vs non-clustered index?', level: 'Intermediate', keywords: ['clustered', 'non-clustered', 'order', 'data', 'index', 'one'], answer: 'A clustered index determines the physical order of rows (one per table). A non-clustered index is a separate structure with pointers to the rows, and a table can have several.' },
      { q: 'What is a foreign key and why is it used?', level: 'Beginner', keywords: ['foreign key', 'reference', 'integrity', 'parent', 'child', 'constraint'], answer: 'A foreign key is a column referencing the primary key of another table. It enforces referential integrity so you cannot reference a row that does not exist.' }
    ],
    'DSA': [
      { q: 'What is the difference between an array and a linked list?', level: 'Beginner', keywords: ['array', 'linked list', 'index', 'memory', 'insert', 'o(1)'], answer: 'Arrays store elements contiguously with O(1) index access but costly inserts in the middle. Linked lists use nodes with pointers: O(1) insert/delete at a known node, O(n) access by position, and extra memory for pointers.' },
      { q: 'Explain time complexity and Big-O notation.', level: 'Beginner', keywords: ['time complexity', 'big-o', 'growth', 'input', 'worst', 'rate'], answer: 'Big-O describes how running time grows with input size, focusing on the worst case and ignoring constants. For example linear search is O(n) and binary search is O(log n).' },
      { q: 'How does binary search work and what is its time complexity?', level: 'Beginner', keywords: ['sorted', 'mid', 'log n', 'binary', 'search', 'half'], answer: 'Binary search works on a sorted array: compare the target with the middle element, then discard the half that cannot contain it. Time complexity is O(log n).' },
      { q: 'What is the difference between a stack and a queue?', level: 'Beginner', keywords: ['lifo', 'fifo', 'stack', 'queue', 'push', 'pop', 'enqueue'], answer: 'A stack is LIFO (last in, first out) with push/pop. A queue is FIFO (first in, first out) with enqueue/dequeue. Stacks suit undo/recursion; queues suit scheduling and BFS.' },
      { q: 'Explain how a hash table works.', level: 'Intermediate', keywords: ['hash', 'key', 'collision', 'bucket', 'o(1)', 'chaining'], answer: 'A hash function converts a key into an array index. Collisions are handled with chaining or open addressing. Average lookup, insert and delete are O(1), worst case O(n).' },
      { q: 'What is the difference between BFS and DFS?', level: 'Intermediate', keywords: ['bfs', 'dfs', 'queue', 'stack', 'graph', 'level', 'shortest path'], answer: 'BFS explores a graph level by level using a queue and finds the shortest path in unweighted graphs. DFS goes as deep as possible using a stack or recursion and is useful for cycle detection and topological sorting.' }
    ]
  };

  const ROLE_TOPICS = {
    'frontend-developer': ['JavaScript', 'React', 'CSS', 'HTML'],
    'backend-developer': ['Python', 'SQL', 'DBMS'],
    'full-stack-developer': ['JavaScript', 'React', 'SQL', 'DBMS'],
    'software-engineer': ['DSA', 'DBMS', 'Python', 'Java'],
    'java-developer': ['Java', 'SQL', 'DBMS'],
    'python-developer': ['Python', 'SQL', 'DBMS'],
    'data-analyst': ['SQL', 'DBMS'],
    'data-scientist': ['Python', 'SQL', 'DBMS'],
    'ml-engineer': ['Python', 'DBMS', 'DSA'],
    'mobile-developer': ['DBMS', 'JavaScript'],
    'devops-engineer': ['DBMS', 'Python'],
    'cloud-engineer': ['DBMS', 'Python'],
    'qa-engineer': ['SQL', 'DBMS', 'Java'],
    'ui-ux-designer': [],
    'digital-marketer': ['SQL'],
    'business-analyst': ['SQL', 'DBMS'],
    'hr-executive': [],
    'accountant': ['SQL'],
    'customer-support': [],
    'cybersecurity-analyst': ['DBMS', 'Python']
  };

  RH2.data = {
    SKILLS, SKILL_BY_NAME, CATEGORY_LABELS, ROLES, ROLE_BY_ID, RESOURCES, CATEGORY_RESOURCES,
    HR_QUESTIONS, TECH_QUESTIONS, ROLE_TOPICS
  };
})();
