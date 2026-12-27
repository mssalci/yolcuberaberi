
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { signOut, onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase/firebaseConfig";
import { Menu, X, User, LogOut, Globe } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

export default function Header() {
  const [user, setUser] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();

  const { language, setLanguage } = useLanguage();
  const isEnglish = language === "en";
  const prefix = isEnglish ? "/en" : "";

  const handleLogout = async () => {
    await signOut(auth);
    router.replace(`${prefix}/giris`);
    setMenuOpen(false);
  };

  const switchLanguage = () => {
    setLanguage(isEnglish ? "tr" : "en");
    setMenuOpen(false);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });

    return () => unsubscribe();
  }, []);

  const closeMenu = () => setMenuOpen(false);

  const links = [
    {
      href: `${prefix}/talep`,
      label: isEnglish ? "Create Request" : "Talep Oluştur",
    },
    {
      href: `${prefix}/talepler`,
      label: isEnglish ? "Requests" : "Talepler",
    },
    {
      href: `${prefix}/eslesmeler`,
      label: isEnglish ? "Matches" : "Eşleşmeler",
    },
    {
      href: `${prefix}/iletisim`,
      label: isEnglish ? "Contact" : "İletişim",
    },
  ];

  const isActive = (href) => router.asPath.split("?")[0] === href;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">

        {/* Logo ve marka */}
        <Link
          href={isEnglish ? "/en" : "/"}
          onClick={closeMenu}
          className="flex shrink-0 items-center gap-2"
        >
          <Image
            src="/favicon.ico"
            alt="ALONGET Logo"
            width={36}
            height={36}
            className="rounded-lg"
          />
          <span className="text-base font-bold tracking-tight text-[#12345A] sm:text-lg">
            ALONGET <span className="font-medium text-slate-600">Yolcu Beraberi</span>
          </span>
        </Link>

        {/* Masaüstü navigasyon */}
        <nav className="hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                isActive(link.href)
                  ? "bg-blue-50 text-[#1455A0]"
                  : "text-slate-600 hover:bg-slate-100 hover:text-[#1455A0]"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Masaüstü kullanıcı alanı */}
        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <button
            onClick={switchLanguage}
            className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            <Globe size={16} />
            {isEnglish ? "TR" : "EN"}
          </button>

          {user ? (
            <>
              <Link
                href={`${prefix}/profil`}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <User size={17} />
                <span className="max-w-32 truncate">
                  {user.displayName || user.email?.split("@")[0]}
                </span>
              </Link>

              <button
                onClick={handleLogout}
                className="flex items-center gap-2 rounded-lg border border-red-100 px-3 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
              >
                <LogOut size={16} />
                {isEnglish ? "Log Out" : "Çıkış"}
              </button>
            </>
          ) : (
            <>
              <Link
                href={`${prefix}/giris`}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                {isEnglish ? "Log In" : "Giriş Yap"}
              </Link>

              <Link
                href={`${prefix}/kayit`}
                className="rounded-lg bg-[#1455A0] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#103F78]"
              >
                {isEnglish ? "Sign Up" : "Kayıt Ol"}
              </Link>
            </>
          )}
        </div>

        {/* Mobil menü butonu */}
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          className="rounded-lg p-2 text-[#12345A] transition hover:bg-slate-100 lg:hidden"
        >
          {menuOpen ? <X size={25} /> : <Menu size={25} />}
        </button>
      </div>

      {/* Mobil navigasyon */}
      {menuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-3 shadow-lg lg:hidden">
          <nav className="flex flex-col gap-1">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={closeMenu}
                className={`rounded-lg px-4 py-3 text-sm font-semibold transition ${
                  isActive(link.href)
                    ? "bg-blue-50 text-[#1455A0]"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="my-3 border-t border-slate-100" />

          {user ? (
            <>
              <Link
                href={`${prefix}/profil`}
                onClick={closeMenu}
                className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <User size={18} />
                {user.displayName || user.email?.split("@")[0]}
              </Link>

              <button
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-semibold text-red-600 hover:bg-red-50"
              >
                <LogOut size={18} />
                {isEnglish ? "Log Out" : "Çıkış Yap"}
              </button>
            </>
          ) : (
            <>
              <Link
                href={`${prefix}/giris`}
                onClick={closeMenu}
                className="block rounded-lg px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {isEnglish ? "Log In" : "Giriş Yap"}
              </Link>

              <Link
                href={`${prefix}/kayit`}
                onClick={closeMenu}
                className="block rounded-lg bg-[#1455A0] px-4 py-3 text-center text-sm font-semibold text-white"
              >
                {isEnglish ? "Sign Up" : "Kayıt Ol"}
              </Link>
            </>
          )}

          <button
            onClick={switchLanguage}
            className="mt-3 flex w-full items-center gap-3 rounded-lg border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            <Globe size={18} />
            {isEnglish ? "Türkçe'ye geç" : "Switch to English"}
          </button>
        </div>
      )}
    </header>
  );
}
