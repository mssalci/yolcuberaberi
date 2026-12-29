
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase/firebaseConfig";
import Loading from "../components/Loading";

export default function RequireAuth({ children }) {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  const isEnglish = router.asPath.startsWith("/en");

  useEffect(() => {
    if (!router.isReady) return;

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setAuthenticated(true);
        setLoading(false);
      } else {
        setAuthenticated(false);

        const loginPath = isEnglish ? "/en/giris" : "/giris";

        router.replace(loginPath).finally(() => {
          setLoading(false);
        });
      }
    });

    return () => unsubscribe();
  }, [router.isReady, isEnglish]);

  if (loading) {
    return <Loading />;
  }

  if (!authenticated) {
    return <Loading />;
  }

  return children;
}
