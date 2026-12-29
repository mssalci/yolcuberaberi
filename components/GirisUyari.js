
import Link from "next/link";
import { useRouter } from "next/router";

export default function GirisUyari() {
  const router = useRouter();
  const isEnglish = router.asPath.startsWith("/en");

  const message = isEnglish
    ? "You must log in to view this page."
    : "Bu sayfayı görüntülemek için giriş yapmalısınız.";

  const buttonText = isEnglish
    ? "Log In"
    : "Giriş Yap";

  const loginUrl = isEnglish
    ? "/en/giris"
    : "/giris";

  return (
    <div className="max-w-xl mx-auto py-16 px-4 text-center">
      <p className="text-lg text-gray-700 mb-6">
        {message}
      </p>

      <Link
        href={loginUrl}
        className="inline-block text-white bg-blue-600 px-6 py-2 rounded hover:bg-blue-700 transition-colors"
      >
        {buttonText}
      </Link>
    </div>
  );
}
