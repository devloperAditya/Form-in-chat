# Form-in-Chat System

A production-ready chat system that converts ambiguous user queries into structured slot requests, renders dynamic forms inside the chat interface, validates input, and maintains conversation context across turns and form submissions.

## Features

- **Hybrid Detection**: Fast rule-based parsing (chrono-node, regex) combined with AWS Bedrock LLM extraction
- **Dynamic Forms**: Declarative FormSpec generates accessible form inputs (date picker, text, slider, select, boolean)
- **Session Memory**: Maintains chat context with last 8 messages + all collected slots (60-minute TTL)
- **WCAG 2.2 AA Accessibility**: Full keyboard navigation, ARIA labels, focus management
- **Privacy by Default**: Ephemeral session storage, optional transcript persistence
- **AWS Bedrock Integration**: Uses Claude 3 Haiku for cost-effective LLM processing

## Tech Stack

### Frontend
- React 18 + TypeScript + Vite
- Tailwind CSS
- React Hook Form + Zod (validation)
- DayPicker (date ranges)
- Native HTML5 inputs (slider, date, etc.)

### Backend
- Node.js 20 + TypeScript
- Firebase Functions (HTTPS)
- Firebase Auth (anonymous)
- Firestore (session storage)
- AWS Bedrock (Claude 3 Haiku)

## Project Structure

```
/app
  /frontend          # React + Vite frontend
    /src
      /components    # ChatWindow, MessageBubble, FormCard, inputs/
      /lib          # API client, validators, types, a11y utils
      /state        # Chat reducer
  /backend/functions # Firebase Functions backend
    /src
      /detectors    # Rules-based slot detection
      /routes       # HTTP endpoints (chat/turn, chat/submit)
      /services     # Session store, form generator, logger
      /schema       # Zod type re-exports
      bedrock.ts    # AWS Bedrock client
      llm.ts        # LLM extraction & continuation
  /shared           # Shared Zod types
```

## Prerequisites

- Node.js 20+
- Firebase CLI (`npm install -g firebase-tools`)
- AWS Account with Bedrock access
- Firebase Project

## Setup

### 1. Clone and Install Dependencies

```bash
# Install root dependencies (if using workspaces)
npm install

# Install frontend dependencies
cd frontend
npm install

# Install backend dependencies
cd ../backend/functions
npm install
```

### 2. Configure AWS Bedrock

#### Enable Claude 3 Haiku in Bedrock

1. Go to AWS Console → Amazon Bedrock
2. Navigate to "Model access"
3. Request access to `anthropic.claude-3-haiku-20240307-v1:0`
4. Wait for approval (usually instant)

#### Set Up AWS Credentials

Create `backend/functions/.env`:

```bash
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key_here
AWS_SECRET_ACCESS_KEY=your_secret_key_here
BEDROCK_MODEL_ID=anthropic.claude-3-haiku-20240307-v1:0
SESSION_TTL_MINUTES=60
PERSIST_TRANSCRIPTS=true
```

### 3. Configure Firebase

#### Initialize Firebase Project

```bash
firebase login
firebase init
```

Select:
- Firestore
- Functions
- Hosting (optional)

#### Set Up Firebase Functions

```bash
cd backend/functions
firebase use --add  # Select your project
```

#### Configure Anonymous Auth

In Firebase Console → Authentication → Sign-in method:
- Enable "Anonymous" sign-in provider

### 4. Update API Configuration

In `frontend/src/lib/api.ts`, set `VITE_API_URL` or use default localhost for development:

```typescript
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5001/form-in-chat/us-central1";
```

For production, set `VITE_API_URL` to your deployed Functions URL. The format is:
`https://<region>-<project-id>.cloudfunctions.net/<function-name>`

Or create `frontend/.env`:
```
VITE_API_URL=https://us-central1-your-project.cloudfunctions.net
```

## Local Development

### Start Firebase Emulators

```bash
# From project root
firebase emulators:start --only functions,firestore
```

This starts:
- Functions emulator: `http://localhost:5001`
- Firestore emulator: `http://localhost:8080`

### Start Frontend

```bash
cd frontend
npm run dev
```

Frontend runs at `http://localhost:5173`

### Run Tests

```bash
# Backend unit tests
cd backend/functions
npm test

# Frontend unit tests
cd frontend
npm test

# E2E tests (requires frontend dev server)
cd frontend
npm run test:e2e
```

## Deployment

### Deploy Backend (Firebase Functions)

```bash
cd backend/functions
npm run build
firebase deploy --only functions
```

Note: Set environment variables in Firebase Console or use `firebase functions:config:set`:

```bash
firebase functions:config:set aws.region="us-east-1"
firebase functions:config:set aws.access_key_id="YOUR_KEY"
firebase functions:config:set aws.secret_access_key="YOUR_SECRET"
```

Or use `.env` file with Firebase Functions (requires `dotenv` setup).

### Deploy Frontend

```bash
cd frontend
npm run build
firebase deploy --only hosting
```

### Deploy Firestore Rules

```bash
firebase deploy --only firestore:rules
```

## Usage

### Example Conversation Flow

1. **User**: "I want to plan a trip to New York"

2. **System** (Bedrock extraction):
   - Detects: `destination` (location), missing `origin`, `departureDate`, `returnDate`, `budget`
   - Returns FormCard with fields:
     - Text input: Origin
     - Date range picker: Travel dates
     - Slider: Budget

3. **User fills form** → Submits

4. **System**: Continues conversation using collected slots:
   - "Great! I found flights from [origin] to New York for [dateRange] within your budget of $[budget]..."

5. **User**: "Make it kid-friendly"

6. **System**: Uses prior slots + message history to provide personalized response

### API Endpoints

#### `POST /turn`

Send user message, receive response + optional form.

**Request:**
```json
{
  "message": "I want to travel to Paris",
  "sessionId": "optional_session_id"
}
```

**Response:**
```json
{
  "messages": [
    { "role": "user", "content": "I want to travel to Paris" },
    { "role": "assistant", "content": "I need a few more details..." }
  ],
  "form": {
    "spec": {
      "formId": "form_123",
      "fields": [...]
    }
  },
  "sessionId": "session_abc123"
}
```

#### `POST /submit`

Submit form data.

**Request:**
```json
{
  "sessionId": "session_abc123",
  "data": {
    "origin": "New York",
    "dateRange": { "start": "2024-03-01", "end": "2024-03-05" },
    "budget": 2000
  }
}
```

**Response:**
```json
{
  "messages": [
    { "role": "assistant", "content": "Great! I found..." }
  ],
  "sessionId": "session_abc123"
}
```

#### `GET /history?sessionId=...`

Retrieve session history (messages + slots).

## Environment Variables

### Backend Functions

| Variable | Description | Default |
|----------|-------------|---------|
| `AWS_REGION` | AWS region for Bedrock | `us-east-1` |
| `AWS_ACCESS_KEY_ID` | AWS access key | Required |
| `AWS_SECRET_ACCESS_KEY` | AWS secret key | Required |
| `BEDROCK_MODEL_ID` | Bedrock model ID | `anthropic.claude-3-haiku-20240307-v1:0` |
| `SESSION_TTL_MINUTES` | Session expiration (minutes) | `60` |
| `PERSIST_TRANSCRIPTS` | Store message transcripts | `true` |

### Frontend

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_URL` | Backend API base URL | `http://localhost:5001/form-in-chat/us-central1` |

## Session Memory

### Structure

- `sessions/{sessionId}` → Session metadata (intent, TTL)
- `sessions/{sessionId}/messages/{messageId}` → Chat messages
- `sessions/{sessionId}/slots/{slotName}` → Collected slot values

### TTL

Sessions expire after 60 minutes (configurable). Firestore rules prevent reads/writes after expiry.

### Context Window

- Last 8 messages sent to Bedrock for continuation
- All collected slots included in system prompt

## Accessibility (WCAG 2.2 AA)

- **Keyboard Navigation**: All inputs and buttons keyboard-accessible
- **ARIA Labels**: Descriptive labels for screen readers
- **Focus Management**: Auto-focus first invalid field on submit error
- **Error Announcements**: `role="alert"` for validation errors
- **Required Indicators**: Visual and ARIA indicators
- **Form Associations**: Proper `htmlFor`/`id` linking

## Testing

### Unit Tests

- Rules detector (date, currency, email, phone, URL parsing)
- Zod validators (form schema generation)
- LLM helpers (history trimming, prompt building)

### E2E Tests (Playwright)

- Ambiguous query → FormCard appears → Fill → Continuation
- Follow-up message uses prior slots + messages
- Keyboard-only form completion

Run: `npm run test:e2e`

## Troubleshooting

### Bedrock Access Denied

- Ensure Claude 3 Haiku model access is enabled in AWS Bedrock Console
- Verify AWS credentials have Bedrock permissions

### Firestore Permission Denied

- Check Firestore rules
- Ensure user is authenticated (anonymous OK)
- Verify session TTL hasn't expired

### Functions Not Deploying

- Check Node.js version (requires 20+)
- Verify `.env` variables or Firebase config
- Review Function logs: `firebase functions:log`

## License

MIT

## Support

For issues, please check:
1. AWS Bedrock model access
2. Firebase project configuration
3. Environment variables
4. Function logs in Firebase Console
