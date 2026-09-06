import './globals.css';
import { Nav } from '@/components/Nav.jsx';

export const metadata = {
  title: 'Job Hunt Agent',
  description: 'Local dashboard for discovering, triaging and preparing job applications.',
};

export const viewport = {
  themeColor: '#0a0c11',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-canvas text-body antialiased">
        <Nav />
        <main className="mx-auto w-full max-w-6xl px-5 pb-20 pt-6">{children}</main>
      </body>
    </html>
  );
}
