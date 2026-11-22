# FindIt – Smart Campus Lost and Found Management System

**Academic Project for INT333: Full-Stack & DevOps Engineering**

---

## 📌 1. Project Overview

**FindIt** is a centralized web portal designed for college campuses. It allows students to report lost belongings, report found items, search through campus reports, inspect potential matches using an automated **100-point rule-based matching algorithm**, and file ownership claims. 

Campus administrators have a dedicated, protected dashboard to manually review proof submitted by claimants, approve or reject claims, and manage item lifecycle statuses (`open` $\to$ `pending_claim` $\to$ `claimed` $\to$ `returned`).

---

## 🛠️ 2. Technology Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **Backend:** Node.js & Express.js
- **Database:** SQLite3
- **DevOps & Infrastructure:**
  - **Reverse Proxy:** Nginx 
  - **Process Management:** Native Linux 
  - **Configuration Management:** Ansible
  - **Monitoring:** Nagios Core 

---

## 📂 3. Project Directory Structure

```text
INT333_PROJECT_LOST&FOUND/
├── .gitignore
├── README.md
│
├── backend/
│   ├── package.json          
│   ├── .env                  
│   ├── uploads/              
│   └── src/
│       ├── server.js         
│       ├── db.js             
│       ├── middleware.js    
│       ├── matcher.js         
│       └── routes/
│           ├── auth.js        
│           ├── items.js       
│           ├── claims.js      
│           └── admin.js       
│
├── frontend/
│   ├── index.html             
│   ├── login.html             
│   ├── register.html          
│   ├── report-lost.html      
│   ├── report-found.html     
│   ├── item-details.html      
│   ├── my-claims.html         
│   ├── admin.html             
│   │
│   ├── css/
│   │   └── style.css         
│   └── js/
│       ├── api.js             
│       ├── auth.js           
│       ├── items.js           
│       ├── report.js         
│       ├── claims.js          
│       └── admin.js           
│
├── database/
│   ├── schema.sql            
│   ├── seed.sql               
│   └── findit.db             
│
└── devops/
    ├── nginx/
    │   └── findit.conf        
    ├── systemd/
    │   └── findit.service     
    ├── ansible/
    │   ├── inventory.ini      
    │   └── deploy.yml         
    └── nagios/
        └── findit_http.cfg    
```

---

