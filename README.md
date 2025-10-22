# Split Bill Web App

A responsive web application for splitting bills with OCR receipt scanning and smart item assignment.

## Features

- 📸 **OCR Receipt Scanning**: Automatically extract items and prices from receipt photos
- 🇮🇩 **Rupiah Support**: Specialized OCR for Indonesian Rupiah currency format
- 🤖 **Smart Assignment**: AI-powered item classification (ready for integration)
- 💰 **Fair Splitting**: Calculate exactly who owes what with shared items support
- 📱 **Responsive Design**: Works perfectly on mobile and desktop
- 🔐 **Authentication**: Email/Password and Google Sign-In support
- 🎨 **Minimalist UI**: Clean design using shadcn/ui components

## Tech Stack

- **Frontend**: Next.js 15, TypeScript, Tailwind CSS, shadcn/ui
- **OCR**: Tesseract.js with Indonesian language support
- **Authentication**: Firebase Auth
- **Database**: Firestore (ready for integration)
- **Storage**: Firebase Storage (ready for integration)

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd split-bill-app
```

2. Install dependencies:
```bash
npm install
```

3. Set up Firebase:
   - Create a new Firebase project at [Firebase Console](https://console.firebase.google.com/)
   - Enable Authentication (Email/Password and Google providers)
   - Create a Firestore database
   - Copy your Firebase configuration

4. Create environment variables:
```bash
cp .env.local.example .env.local
```

Edit `.env.local` and add your Firebase configuration:
```
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
```

5. Run the development server:
```bash
npm run dev
```

6. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── globals.css        # Global styles
│   ├── layout.tsx         # Root layout with AuthProvider
│   └── page.tsx           # Main application page
├── components/
│   ├── auth/              # Authentication components
│   │   └── LoginForm.tsx
│   ├── receipt/           # Receipt upload & OCR
│   │   └── ReceiptUpload.tsx
│   ├── split/             # Split bill interface
│   │   └── SplitBillInterface.tsx
│   └── ui/                # shadcn/ui components
├── contexts/
│   └── AuthContext.tsx    # Authentication context
├── lib/
│   ├── firebase.ts        # Firebase configuration
│   ├── ocr.ts            # OCR processing with Rupiah detection
│   └── utils.ts          # Utility functions
└── types/
    └── index.ts          # TypeScript type definitions
```

## Usage

1. **Sign In**: Create an account or use Google Sign-In
2. **Upload Receipt**: Take a photo or upload an image of your receipt
3. **OCR Processing**: The app automatically extracts items and prices
4. **Add People**: Add the people who need to split the bill
5. **Assign Items**: Click on items to assign them to different people
6. **Review & Split**: See exactly who owes what

## OCR Features

- **Indonesian Rupiah Detection**: Recognizes various Rupiah formats:
  - `Rp 50.000`
  - `50.000`
  - `Rp50.000`
  - `IDR 50,000`

- **Smart Item Extraction**: Automatically identifies food items and prices
- **Pattern Recognition**: Uses multiple patterns to detect different receipt formats

## Deployment

### Vercel (Recommended)

1. Push your code to GitHub
2. Connect your repository to [Vercel](https://vercel.com)
3. Add your environment variables in Vercel dashboard
4. Deploy!

### Other Platforms

The app can be deployed to any platform that supports Next.js:

- Netlify
- AWS Amplify
- Railway
- DigitalOcean App Platform

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

If you encounter any issues or have questions, please create an issue in the repository.