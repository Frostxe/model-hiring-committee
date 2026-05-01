# Model Hiring Committee

### What is it?
An interactive web application designed for a classroom activity. Three real AI models process three emails in different languages (Russian, Kyrgyz, and English). Students evaluate the results and vote for the best-performing model.

### Tech Stack
*   **React + Vite** — A modern frontend framework for ultra-fast development.
*   **Groq API** — A service providing lightning-fast access to state-of-the-art AI models.
*   **Llama 3.1 8B, Llama 3.3 70B, Llama 4 Scout** — Three cutting-edge models compared within the application.
*   **LangChain Concepts** — Utilizes prompt engineering and model comparison methodologies.

### How to Run Locally
1.  **Clone the repository:**
    ```bash
    git clone https://github.com/Frostxe/model-hiring-committee.git
    ```
2.  **Install dependencies:**
    ```bash
    npm install
    ```
3.  **Get an API Key:**
    Sign up at [console.groq.com](https://console.groq.com/) and create a free API key.
4.  **Set up Environment Variables:**
    Create a `.env` file in the root directory and add:
    ```env
    VITE_GROQ_API_KEY=your_api_key_here
    ```
5.  **Start the development server:**
    ```bash
    npm run dev
    ```
6.  **Open the app:**
    Navigate to [http://localhost:5173](http://localhost:5173) in your browser.

### How it Works
1.  **Launch:** Click the "RUN ALL 3 MODELS" button.
2.  **Processing:** The app sends each email to three different models simultaneously via the Groq API.
3.  **Anonymity:** Models are shuffled randomly — students only see them labeled as Model A, B, or C until the final reveal.
4.  **Evaluation:** Students rate each response based on 4 criteria: language detection, category accuracy, urgency detection, and the language of the response itself.
5.  **Verdict:** The final screen displays the total score for each model, at which point the real names can be revealed for classroom discussion.
