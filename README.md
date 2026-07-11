# FinTrack — AI-Powered Personal Finance & Prediction Platform

FinTrack is a full-stack, AI-powered personal finance and expense prediction system. It allows users to log transactions, set category budgets with live visual warnings, import bank CSV statements, parse bank SMS alerts, and use machine learning to predict future expenses and automatically categorize merchants.

---

## 🌟 Key Features

*   **Smart Dashboard**: Real-time overview of cash flow (Income, Expenses, Savings) with interactive charts. Features a **Cash Flow Deficit Alert** and warning if monthly spending exceeds income.
*   **Transactions & Budgets**: Complete logging of incomes and expenses. Category-level budgets display live spent progress meters and overrun badges.
*   **Bank & UPI Statement Syncing**:
    *   **Pasted SMS alerts**: Paste bank transaction SMS notifications to extract dates, merchants, and amounts.
    *   **CSV statement uploads**: Drag and drop bank statement files to bulk-import transactions instantly.
*   **Gemini AI Semantic Matching**: Integrates the **Google Gemini API** with structured JSON schemas to read transaction descriptions and automatically categorize merchants (e.g., mapping "Zomato" or "Swiggy" to "Food").
*   **AI Expense Forecasting**: Built-in machine learning service running **Facebook Prophet** to forecast your future monthly spending trends based on historical logs.
*   **Secure Password Recovery (Resend API)**: Features a password change form in the profile and an email-based password reset system on the login screen using the **Resend API**.
    *   *Dev Mode Fallback:* If a Resend API key is not configured, the app detects sandbox limits and displays a direct reset button in the browser for hassle-free developer testing.
*   **Browser Back Button History Support**: Utilizes URL hash-based routing (`/#dashboard`, `/#expenses`) to synchronize SPA state, allowing standard browser back and forward navigation without exiting the site.

---

## 🛠️ Technology Stack

### **Frontend**
*   **React** (Vite development environment)
*   **TypeScript** for type-safe code structure
*   **Tailwind CSS** for layout styling
*   **Recharts** for interactive visual charts
*   **TanStack Query (React Query)** for server-state caching

### **Backend API**
*   **FastAPI** (Python web framework)
*   **MongoDB** (NoSQL database via Motor Async Driver)
*   **Pydantic** for schema validations
*   **JWT Tokens & OAuth2** for secure authentication

### **AI & ML Microservice**
*   **Google Gemini API** for semantic zero-shot categorization
*   **Facebook Prophet** for time-series expense predictions
*   **Pandas & NumPy** for statement parsing and computations

*Note: Redis is NOT required. The stack has been fully standardized to run in-memory for simpler deployment and testing.*

---

## 🚀 Getting Started

### **Prerequisites**
Before running the application, make sure you have:
1.  **Node.js** (version 18 or higher)
2.  **Python** (version 3.11 or higher)
3.  **MongoDB** running locally on default port `27017`

### **Installation & Execution**

1.  **Clone the Repository**:
    ```bash
    git clone https://github.com/KTejeswar/FinTrack-AI.git
    cd FinTrack-AI
    ```

2.  **Install Root Dependencies**:
    From the root directory, run:
    ```bash
    npm install
    ```

3.  **Configure Environment Variables**:
    Create a `.env` file in the `backend/` directory:
    ```env
    # Secrets
    SECRET_KEY=your-secret-key-here-change-in-production
    MONGODB_URL=mongodb://localhost:27017
    DATABASE_NAME=finance_tracker

    # API Keys
    GOOGLE_API_KEY=your-gemini-api-key-here
    RESEND_API_KEY=your-resend-api-key-here
    ```

4.  **Start All Services Concurrently**:
    From the root directory, run:
    ```bash
    npm run dev
    ```
    This single command concurrently spins up:
    *   **React Frontend**: `http://localhost:3000`
    *   **FastAPI Backend**: `http://localhost:8000`
    *   **ML Microservice**: `http://localhost:8001`

---

## 📂 Project Directory Structure

```
/frontend           # React SPA (Vite + TypeScript)
/backend            # FastAPI Backend API and database drivers
/ml-service         # Prophet forecasting and Gemini AI category routines
/docs               # Architecture plans and walkthrough summaries
/tests              # Unit and integration test suites
```

---

## 🔗 API Documentation
When the backend API is active, you can access self-documenting interactive API layouts:
*   **Swagger Docs**: `http://localhost:8000/docs`
*   **Redoc**: `http://localhost:8000/redoc`