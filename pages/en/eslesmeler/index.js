
import { useState } from "react";
import Taleplerim from "./taleplerim";
import Tekliflerim from "./tekliflerim";

export default function MatchesPage() {
  const [activeTab, setActiveTab] = useState("myRequests");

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
          <h1 className="text-2xl font-bold">My Matches</h1>
          <p className="text-blue-100 text-sm mt-2">
            Track your requests and the offers you have submitted.
          </p>
        </div>

        <div className="bg-white rounded-2xl p-2 shadow-sm mb-6">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setActiveTab("myRequests")}
              className={tabClass("myRequests")}
            >
              My Requests
            </button>

            <button
              onClick={() => setActiveTab("myOffers")}
              className={tabClass("myOffers")}
            >
              My Offers
            </button>
          </div>
        </div>

        {activeTab === "myRequests" && <Taleplerim />}
        {activeTab === "myOffers" && <Tekliflerim />}
      </div>
    </div>
  );
}
