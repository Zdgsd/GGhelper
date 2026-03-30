# GHelper Sales Assistant

This is a consultative inside sales assistant application for product catalog management.

## Deployment to Vercel

To deploy this application to Vercel, follow these steps:

1.  **Connect your repository:** Link your GitHub, GitLab, or Bitbucket repository to Vercel.
2.  **Configure Environment Variables:**
    *   Navigate to your project in the Vercel Dashboard.
    *   Go to **Settings** > **Environment Variables**.
    *   Add the following variables:
        *   `VITE_LOGIN_EMAIL`: Your desired login email (e.g., `sales@simplygoldstar.com`).
        *   `VITE_LOGIN_PASSWORD`: Your desired login password (e.g., `BeS1SaL3sT3aM`).
        *   `GEMINI_API_KEY`: Your Gemini API key for AI features.
3.  **Deploy:** Click **Deploy**. Vercel will build the application and inject these environment variables at runtime.
