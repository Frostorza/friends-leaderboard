import './globals.css';

export const metadata = {
  title: process.env.NEXT_PUBLIC_LEADERBOARD_TITLE || 'Money Leaderboard',
  description: 'Who among us is making the most money?',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
