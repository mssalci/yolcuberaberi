
import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import Taleplerim from "./taleplerim";
import Tekliflerim from "./tekliflerim";

export default function EslesmelerPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("taleplerim");

  useEffect(() => {
    if (router.isReady) {
      setActiveTab(
        router.query.tab === "tekliflerim" ? "tekliflerim" : "taleplerim"
      );
    }
  }, [router.isReady, router.query.tab]);

  const sekmeDegistir = (tab) => {
    setActiveTab(tab);

    router.push(
      {
        pathname: router.pathname,
        query: { ...router.query, tab },
      },
      undefined,
      { shallow: true }
    );
  };

  const tabClass = (tab) =>
    `flex-1 px-4 py-3 text-sm font-semibold rounded-xl transition ${
      activeTab === tab
        ? "bg-[#12345A] text-white shadow-sm"
        : "bg-white text-slate-600 hover:bg-slate-100"
    }`;

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6">
      <div className="max-w-4xl mx-auto">
        <div className="bg-[#12345A] text-white rounded-2xl p-6 mb-6 shadow-sm">
          <h1 className="text-2xl font-bold">Eşleşmeler</h1>
          <p className="text-blue-100 text-sm mt-2">
            Taleplerinizi ve verdiğiniz teklifleri buradan takip edebilirsiniz.
          </p>
        </div>

        <div className="bg-white rounded-2xl p-2 shadow-sm mb-6">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => sekmeDegistir("taleplerim")}
              className={tabClass("taleplerim")}
            >
              Taleplerim
            </button>

            <button
              onClick={() => sekmeDegistir("tekliflerim")}
              className={tabClass("tekliflerim")}
            >
              Tekliflerim
            </button>
          </div>
        </div>

        {activeTab === "taleplerim" && <Taleplerim />}
        {activeTab === "tekliflerim" && <Tekliflerim />}
      </div>
    </div>
  );
}
