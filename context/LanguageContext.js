
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { useRouter } from "next/router";

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const router = useRouter();

  const [language, setLanguage] = useState("tr");

  useEffect(() => {
    if (!router.isReady) return;

    const currentPath = router.asPath.split(/[?#]/)[0];

    const currentLanguage =
      currentPath === "/en" ||
      currentPath.startsWith("/en/")
        ? "en"
        : "tr";

    setLanguage(currentLanguage);
  }, [router.asPath, router.isReady]);

  const changeLanguage = async (newLanguage) => {
    if (newLanguage !== "tr" && newLanguage !== "en") {
      return;
    }

    if (!router.isReady) return;

    const currentUrl = router.asPath;

    const hashIndex = currentUrl.indexOf("#");

    const urlWithoutHash =
      hashIndex !== -1
        ? currentUrl.substring(0, hashIndex)
        : currentUrl;

    const hash =
      hashIndex !== -1
        ? currentUrl.substring(hashIndex)
        : "";

    const queryIndex = urlWithoutHash.indexOf("?");

    const currentPath =
      queryIndex !== -1
        ? urlWithoutHash.substring(0, queryIndex)
        : urlWithoutHash;

    const queryString =
      queryIndex !== -1
        ? urlWithoutHash.substring(queryIndex)
        : "";

    let newPath;

    const isEnglishPath =
      currentPath === "/en" ||
      currentPath.startsWith("/en/");

    if (newLanguage === "en") {
      newPath = isEnglishPath
        ? currentPath
        : currentPath === "/"
          ? "/en"
          : `/en${currentPath}`;
    } else {
      newPath = isEnglishPath
        ? currentPath.replace(/^\/en(?=\/|$)/, "") || "/"
        : currentPath;
    }

    const destination = `${newPath}${queryString}${hash}`;

    if (destination === currentUrl) {
      setLanguage(newLanguage);
      return;
    }

    try {
      const success = await router.push(destination);

      if (success) {
        setLanguage(newLanguage);
      }
    } catch (error) {
      console.error("Language change error:", error);
    }
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        changeLanguage,
        setLanguage: changeLanguage,
        isEnglish: language === "en",
        isTurkish: language === "tr",
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error(
      "useLanguage must be used within a LanguageProvider"
    );
  }

  return context;
}
