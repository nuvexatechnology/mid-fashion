import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CartProvider } from "@/components/cart/cart-context";
import { UserAuthProvider } from "@/components/auth/user-auth-context";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { AuthModal } from "@/components/auth/AuthModal";

import { ToastContainer } from "@/components/ui/toast";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#1B242B",
};

export const metadata: Metadata = {
  title: "midfashion | Contemporary Apparel & Everyday Luxury",
  description: "midfashion - Modern contemporary apparel crafted with organic cottons, tailored silhouettes, and refined grey-blue & warm stone aesthetics. Direct WhatsApp ordering & India Post tracking.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body suppressHydrationWarning className="bg-[#1B242B] text-[#F4F6F8] min-h-screen flex flex-col font-sans antialiased selection:bg-[#CFC27E] selection:text-[#151D23]">
        <UserAuthProvider>
          <CartProvider>
            <Header />
            <main className="flex-1">{children}</main>
            <CartDrawer />
            <AuthModal />
            <Footer />
            <ToastContainer />
          </CartProvider>
        </UserAuthProvider>
      </body>
    </html>
  );
}