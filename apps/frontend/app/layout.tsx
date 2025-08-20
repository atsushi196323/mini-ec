import { Inter } from 'next/font/google';

import type { Metadata } from 'next';

import './globals.css';

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Mini EC Store',
  description: 'A minimal e-commerce learning project',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): JSX.Element {
  return (
    <html lang="ja">
      <body className={inter.className}>
        <header className="bg-blue-600 text-white p-4">
          <div className="container mx-auto flex justify-between items-center">
            <h1 className="text-2xl font-bold">
              <a href="/" className="hover:text-blue-200">Mini EC Store</a>
            </h1>
            <nav className="flex space-x-4">
              <a href="/" className="hover:text-blue-200 transition-colors">Home</a>
              <a href="/cart" className="hover:text-blue-200 transition-colors">Cart</a>
            </nav>
          </div>
        </header>
        <main className="container mx-auto p-4 min-h-screen">
          {children}
        </main>
        <footer className="bg-gray-800 text-white p-4 mt-8">
          <div className="container mx-auto text-center">
            <p>&copy; 2024 Mini EC Store</p>
          </div>
        </footer>
      </body>
    </html>
  )
}