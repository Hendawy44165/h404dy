**Priority definitions:**

- **Must:** Required before production launch.
- **Should:** Important, but can be implemented shortly after launch.
- **Could:** Future enhancement.

## **1. Functional requirements**

### **1.1 Product catalog**

| ID    | Priority | Requirement                                                                            |
| ----- | -------- | -------------------------------------------------------------------------------------- |
| FR-01 | Must     | Customers can browse products.                                                         |
| FR-02 | Must     | Customers can view product details, images, descriptions, prices, and available sizes. |
| FR-03 | Must     | Products support variants such as size and color.                                      |
| FR-04 | Must     | Customers can filter and sort products.                                                |
| FR-05 | Must     | Customers can see whether a specific variant is in stock.                              |
| FR-06 | Should   | Customers can search for products.                                                     |

### **1.2 Shopping cart**

| ID    | Priority | Requirement                                                                                            |
| ----- | -------- | ------------------------------------------------------------------------------------------------------ |
| FR-07 | Must     | Customers can add product variants to their cart.                                                      |
| FR-08 | Must     | Customers can update quantities and remove items.                                                      |
| FR-09 | Must     | The system validates current prices and stock during checkout, not just when adding items to the cart. |
| FR-10 | Should   | Cart contents persist across sessions.                                                                 |

### **1.3 Checkout and orders**

| ID    | Priority | Requirement                                                                          |
| ----- | -------- | ------------------------------------------------------------------------------------ |
| FR-11 | Must     | Customers can checkout by providing their contact information and delivery address.  |
| FR-12 | Must     | Customers can select an available payment method.                                    |
| FR-13 | Must     | Customers can review the complete order total before placing an order.               |
| FR-14 | Must     | Customers receive confirmation after a successful order.                             |
| FR-15 | Must     | Customers can view their order status.                                               |
| FR-16 | Must     | The system supports order cancellation according to the brand's cancellation policy. |
| FR-17 | Should   | Customers receive order updates through email or SMS.                                |

### **1.4 Administration**

| ID    | Priority | Requirement                                                            |
| ----- | -------- | ---------------------------------------------------------------------- |
| FR-18 | Must     | Administrators can create, update, and deactivate products.            |
| FR-19 | Must     | Administrators can manage product variants and their stock quantities. |
| FR-20 | Must     | Administrators can view and manage orders.                             |
| FR-21 | Must     | Administrators can update order statuses.                              |
| FR-22 | Should   | Administrators can view basic sales and order statistics.              |

## **2. Non-functional requirements**

These are particularly important. A store can have all the right features and still be unsafe to launch.

### **2.1 Security**

| ID     | Priority | Requirement                                                                                            |
| ------ | -------- | ------------------------------------------------------------------------------------------------------ |
| NFR-01 | Must     | Passwords must be securely hashed using an established password-hashing algorithm.                     |
| NFR-02 | Must     | All production traffic must use HTTPS.                                                                 |
| NFR-03 | Must     | Every protected operation must enforce server-side authorization.                                      |
| NFR-04 | Must     | Customers must only access their own orders and personal information.                                  |
| NFR-05 | Must     | Administrative operations must require authorized admin accounts.                                      |
| NFR-06 | Must     | Validate and sanitize untrusted input on the server.                                                   |
| NFR-07 | Must     | Protect against SQL injection, XSS, CSRF where applicable, and other common web vulnerabilities.       |
| NFR-08 | Must     | Never store raw payment card details or sensitive payment credentials. Use a trusted payment provider. |
| NFR-09 | Must     | Secrets and credentials must not be exposed in source code or client-side applications.                |
| NFR-10 | Should   | Apply rate limiting to authentication, checkout, and other sensitive endpoints.                        |
| NFR-11 | Should   | Record security-relevant administrative actions in an audit log.                                       |

### **2.1.1 JWT security (OWASP)**

| ID     | Priority | Requirement                                                                                                                               |
| ------ | -------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-45 | Must     | JWT verification must enforce an explicit server-side algorithm allowlist, reject `alg: none`, and never select the algorithm from the token header. |
| NFR-46 | Must     | Symmetric (`HMAC`) and asymmetric (`RSA`/`ECDSA`/`EdDSA`) JWT verification paths must be strictly separated to prevent algorithm-confusion attacks. |
| NFR-47 | Must     | JWT verification must never trust key material or key URLs in untrusted headers (`jwk`, `jku`, `x5u`, `x5c`); `kid` may only select from a trusted local key store. |
| NFR-48 | Must     | JWT signing keys must be cryptographically strong (HMAC secrets at least the hash output size, e.g., >= 256 bits for `HS256`) and never exposed to clients. |
| NFR-49 | Must     | JWT verification must always validate the cryptographic signature and registered claims (`exp`, `nbf`, `iss`, `aud`), keeping access token lifetimes short. |
| NFR-50 | Must     | Unencrypted JWT (JWS) payloads must not contain passwords, secrets, or sensitive personal information.                                    |
| NFR-51 | Must     | Browser-based JWT session tokens must not be stored in `localStorage` or `sessionStorage`; use `HttpOnly`, `Secure`, `SameSite` cookies over HTTPS. |
| NFR-52 | Must     | Token lifecycle must support revocation on logout, password change, or compromise (short-lived access tokens with refresh token rotation and/or a server-side deny list). |
| NFR-53 | Should   | Use actively maintained, standard JWT libraries rather than custom parsing or cryptographic verification.                                 |

### **2.2 Reliability and data integrity**

| ID     | Priority | Requirement                                                                                               |
| ------ | -------- | --------------------------------------------------------------------------------------------------------- |
| NFR-12 | Must     | An order must not be marked paid until payment has been verified through a trusted server-side mechanism. |
| NFR-13 | Must     | Payment callbacks and webhook processing must be idempotent.                                              |
| NFR-14 | Must     | Repeated checkout requests must not create duplicate orders or duplicate charges.                         |
| NFR-15 | Must     | Order creation and inventory updates must preserve data consistency.                                      |
| NFR-16 | Must     | Inventory must never become negative because of concurrent purchases.                                     |
| NFR-17 | Must     | Failed operations must not leave partially updated or inconsistent business data.                         |
| NFR-18 | Must     | Temporary external-service failures must be handled without losing orders or payment events.              |
| NFR-19 | Must     | The system must have automated database backups and a documented restoration procedure.                   |
| NFR-20 | Should   | Failed asynchronous operations must support retrying and recovery.                                        |

### **2.3 Concurrency and race conditions**

This deserves its own attention for clothing stores because multiple customers may purchase the same size and color simultaneously.

| ID     | Priority | Requirement                                                                             |
| ------ | -------- | --------------------------------------------------------------------------------------- |
| NFR-21 | Must     | Stock validation and stock deduction must be atomic.                                    |
| NFR-22 | Must     | Concurrent purchases must not oversell available inventory.                             |
| NFR-23 | Must     | Price and stock must be revalidated against authoritative server-side data at checkout. |
| NFR-24 | Must     | A payment webhook must not process the same payment event twice.                        |
| NFR-25 | Must     | Concurrent administrative inventory updates must not silently overwrite each other.     |

**Example race condition:**

**Scenario: One remaining Medium-sized shirt**

**Customer A**

Checks stock = 1

**Customer B**

Checks stock = 1

Both attempt to purchase simultaneously.

Correct result

One purchase succeeds; the other receives an out-of-stock response.

Incorrect result

Both purchases succeed, leaving inventory at -1.

Implementation expectation: use database transactions and atomic conditional updates or appropriate row-level locking. Do not rely on frontend stock checks.

### **2.4 Monitoring and observability**

| ID     | Priority | Requirement                                                                             |
| ------ | -------- | --------------------------------------------------------------------------------------- |
| NFR-26 | Must     | Application errors must be logged with enough context to investigate them.              |
| NFR-27 | Must     | Monitor application availability and server errors.                                     |
| NFR-28 | Must     | Monitor payment failures and webhook processing failures.                               |
| NFR-29 | Must     | Monitor database connectivity and critical database errors.                             |
| NFR-30 | Must     | Logs must not expose passwords, payment credentials, or sensitive customer information. |
| NFR-31 | Should   | Track checkout conversion and checkout abandonment.                                     |
| NFR-32 | Should   | Monitor unusually slow API responses and database queries.                              |
| NFR-33 | Should   | Configure alerts for critical failures, such as payment processing outages.             |

### **2.5 Performance and scalability**

| ID     | Priority | Requirement                                                                                      |
| ------ | -------- | ------------------------------------------------------------------------------------------------ |
| NFR-34 | Must     | Product browsing and checkout must perform acceptably under expected launch traffic.             |
| NFR-35 | Must     | Product images must be optimized for web delivery.                                               |
| NFR-36 | Must     | API endpoints must avoid unnecessary database queries and excessive data retrieval.              |
| NFR-37 | Should   | Frequently accessed catalog data should support caching.                                         |
| NFR-38 | Should   | The application should support increasing traffic without requiring major architectural changes. |
| NFR-39 | Must     | The system must support at least 10,000 concurrent active users browsing and checking out simultaneously without service degradation or data corruption. |

### **2.6 Maintainability and deployment**

| ID     | Priority | Requirement                                                                   |
| ------ | -------- | ----------------------------------------------------------------------------- |
| NFR-40 | Must     | Production configuration and development configuration must be separated.     |
| NFR-41 | Must     | Database schema changes must use version-controlled migrations.               |
| NFR-42 | Must     | Production deployment must not expose debug tools or development credentials. |
| NFR-43 | Must     | Critical application functionality must have automated tests.                 |
| NFR-44 | Should   | Deployments should support rollback to a previous working version.            |

## **3. The most important production acceptance scenarios**

Don't just check whether the features exist. Verify that the system behaves correctly in failure situations.

| Scenario                                        | Expected behavior                                            |
| ----------------------------------------------- | ------------------------------------------------------------ |
| Two customers buy the last item                 | Only one succeeds.                                           |
| Customer clicks Pay twice                       | No duplicate order or charge.                                |
| Payment succeeds but browser closes             | Order is eventually reconciled and recorded correctly.       |
| Payment provider sends the same webhook twice   | Event is processed only once.                                |
| Payment provider becomes unavailable            | Checkout fails safely; no falsely paid order.                |
| Server crashes during checkout                  | No inconsistent order or inventory state.                    |
| Customer accesses another customer's order ID   | Access is denied.                                            |
| Admin changes stock while a customer checks out | No lost update or overselling.                               |
| Database backup is needed                       | Database can be restored successfully.                       |
| Application encounters an unexpected exception  | Error is logged and sensitive information remains protected. |
| 10,000 concurrent users interact with the store | System remains available and responsive; data consistency and transactional integrity are preserved under load. |
