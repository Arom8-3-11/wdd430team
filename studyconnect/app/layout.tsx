import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { ToastProvider } from "@/components/ui/Toast";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "StudyConnect", template: "%s | StudyConnect" },
  description:
    "Organize academic work, share study materials, and connect with classmates.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-emerald-900 focus:shadow-lg"
        >
          Skip to main content
        </a>

        <AuthProvider>
          <ToastProvider>
            <Header />

            <main
              id="main-content"
              tabIndex={-1}
              className="flex-1 outline-none"
            >
              {children}
            </main>

            <Footer />
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
