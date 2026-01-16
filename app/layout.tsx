import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Natural Resources Revenue Dashboard',
  description: 'Interactive visualization of natural resource commodity revenue with AI-powered insights',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-surface-400 antialiased">
        <div className="energy-gradient fixed inset-0 pointer-events-none" />
        <div className="relative z-10">
          {children}
        </div>
      </body>
    </html>
  );
}
