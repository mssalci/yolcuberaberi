
import { useRouter } from "next/router";

export default function Loading({ message }) {
  const router = useRouter();
  const isEnglish = router.asPath.startsWith("/en");

  const defaultMessage = isEnglish
    ? "Loading..."
    : "Yükleniyor...";

  return (
    <div
      className="flex flex-col items-center justify-center mt-10"
      role="status"
      aria-live="polite"
    >
      <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />

      <p className="text-center mt-4 text-gray-600">
        {message || defaultMessage}
      </p>
    </div>
  );
}
