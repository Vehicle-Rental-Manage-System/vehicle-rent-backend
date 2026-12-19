# Vehicle Rental Management System

**Project Proposal**  
JavaScript Team Project — WEP Generation 2027

## Cover Information

JavaScript Team Project — WEP Generation 2027

Cover Information

| Information | Details |
| --- | --- |
| Project Title | Vehicle Rental Management System |
| Class | C |
| Group | Group 1 |
| Team Members and Roles | Soksan SOU ( Team lead ), Lyheng VONG ( Frontend ), Chantrea BIS ( Backend ), <br>Youra DOME ( DevOps ) |
| Follow-up Teacher | Mengheang PHO |
| Date | 22 December 2026 |


## 1. Introduction

Vehicle rental management systems help owners easily manage customer information, rentals, and payment records. Some rental businesses still track vehicle details, customer records, rental dates, and payments using notebooks, phone calls, or separate spreadsheets. These methods make it harder to check availability, keep records consistent, and coordinate reservations. Our team proposes a Vehicle Rental Management System to support both customers and rental staff. This proposal outlines the problem, objectives, proposed solution, team responsibilities, timeline, and project risks.


## 2. Problem statement

Vehicle rental businesses may find it difficult to manage vehicle availability and​ payment records when information is handled manually or stored in separate places. This can lead to delays, confusion, and mistakes in daily operations.


**Evidence to collect and validate through interviews and observations:**

Staff may need extra time to check vehicle availability when records are kept in notebooks or separate files.

Employees may repeatedly enter customer and rental details by hand.

Separate reservation records may increase the risk of overlapping or double bookings.

Owners may find it difficult to review rental transactions and understand business activity.


**Impact: These issues can waste staff time, create confusion, and reduce customer satisfaction.**


## 3. Objectives

| No. | Objective | How to check at the demo |
| --- | --- | --- |
| 1 | Help the owner store and manage vehicle details, rental prices, and real-time availability. | Add, edit, and view vehicle records with updated availability status. |
| 2 | Allow the owner to record and track customer information. | Create, update, and manage sample customer records. |
| 4 | Organize rental transactions, payment records, and returns for easy business review. | Display and review sample rental, payment, and vehicle return records. |


## 4. Proposed solution

We propose building a web-based Vehicle Rental Management System designed exclusively for the business owner. Instead of a public customer website or multi-staff dashboard, the system provides a single, centralized private interface where the owner can manage vehicles, record customer bookings, track returns, and review payment history.


**How the system works:**

Manage vehicles: The owner adds vehicle images, descriptions, rental prices, and current availability status.

Record customer details: The owner enters customer contact information and required documents (such as ID or driver's license) when a rental is arranged offline or by phone.

Track payments: The owner records rental fees, deposits.

Process returns: The owner marks a vehicle as returned, optionally uploads inspection photos, and automatically updates its status back to available.

Monitor business activity: The owner reviews organized lists of active rentals, past bookings, and payment records in one place.


**Proposed technologies:**

| Technology | Purpose |
| --- | --- |
| HTML | Build the structure of website pages. |
| CSS | Style the website and user interface. |
| JavaScript | Implement user interactions and application logic. |
| Node.js and Express.js | Build the backend application and handle requests. |
| MySQL | Store vehicle, customer, booking, and payment information. |
| S3-Compatible Object Storage | Stores large binary files—such as vehicle photos, damage/return inspection pictures, and customer ID or driver-license documents—outside your application server and database. |
| Docker & Docker Compose | Packages your application and its dependencies into portable containers (Docker) and defines/runs multi-container setups together (Docker Compose). |
| Linux + Nginx + Let's Encrypt (TLS/HTTPS) | Together, these form the hosting OS, traffic gateway/reverse proxy, and encryption layer that make your app safe to expose on the public internet. |
| GitHub | Manage source code and collaborate as a team. |


**Comparison of possible solutions:**

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| 1. Manual management | Simple to start; no software development required. | Harder to organize records and track bookings as activity grows. |
| 2. Spreadsheet management | Stores information digitally in an organized format. | Checking availability, preventing overlaps, and linking payments still require manual work. |
| 3. Owner-only web-based system | Centralized records, automated availability tracking, and simpler management without the overhead of a public website. | Requires development time and technical knowledge. |


**Our choice: Option 3 — Owner-Only Web-Based System. It best supports the project objectives by giving the business owner one centralized, reliable place to manage vehicles, customers, bookings, and rental transactions. Focusing solely on the owner's workflow keeps the first version simple, practical, and easy to demonstrate.**


## 5. Team roles and timeline


## 5.1 Team roles and responsibilities

| Team member | Role | Responsibilities |
| --- | --- | --- |
| Soksan SOU | Project Leader & Documentation | Organize the team, assign tasks, and monitor overall progress.<br>Manage project timelines and lead final documentation/reporting.<br>Manage GitHub repositories |
| Lyheng VONG | Frontend Developer & UI Tester | Build website pages and customer interfaces using HTML, CSS, and JavaScript.<br> Test frontend user flows and fix UI/UX bugs. |
| Chantrea BIS | Backend & Database Developer | Develop server functionality and APIs using Node.js and Express.js.<br>Design, build, and manage the MySQL database. |
| Youra DOME | DevOps & QA Tester | Deployment, and server environment setup (DevOps).<br>Run end-to-end workflow testing, report bugs, and verify fixes. |


## 5.2 Project timeline

| Period | Main activities | Expected result |
| --- | --- | --- |
| W52 | Research the problem, interview users, prepare the proposal, and plan the project. | Proposal and initial project plan completed. |
| W53 | Design the interface, prepare the database, and develop the main website and system functions. | Initial working version of the system. |
| W1 | Complete essential functions, test workflows, fix bugs, and prepare the presentation. | Tested system ready for demonstration. |


## 6. Risks

| Risk | Likelihood | Plan to manage it |
| --- | --- | --- |
| Development delays | Medium | Divide work into small tasks and review progress regularly. |
| Database errors or data loss | Medium | Test database operations and keep development backups. |
| Team communication problems | Medium | Hold regular meetings and track work in GitHub Projects. |
| Booking errors or incorrect availability | High | Test the booking workflow and validate dates and user inputs. |


## 7. Conclusion

The Vehicle Rental Management System aims to improve how vehicle rental businesses organize their daily operations.
• Staff can manage vehicle availability and customer rentals in one system.
• Business owners can review organized rental and payment records.
We believe this project is worth building because it addresses practical challenges in vehicle rental management and allows our team to apply JavaScript development skills to a real-world problem.
