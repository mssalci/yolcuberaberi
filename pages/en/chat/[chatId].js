
import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "../../../firebase/firebaseConfig";

export default function ChatPage() {
  const router = useRouter();
  const { chatId } = router.query;

  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((u) => {
      setUser(u);
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!router.isReady || !chatId || authLoading) return;

    if (!user) {
      setMessages([]);
      return;
    }

    const q = query(
      collection(db, "chat", chatId, "messages"),
      orderBy("zaman", "asc")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setMessages(
          snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }))
        );
        setError("");
      },
      (err) => {
        console.error("Failed to load messages:", err);
        setError("Could not load message history.");
      }
    );

    return () => unsubscribe();
  }, [router.isReady, chatId, user, authLoading]);

  const handleSend = async (e) => {
    e.preventDefault();

    if (!user || !chatId || !message.trim() || sending) return;

    try {
      setSending(true);
      setError("");

      await addDoc(
        collection(db, "chat", chatId, "messages"),
        {
          mesaj: message.trim(),
          gonderenId: user.uid,
          zaman: serverTimestamp(),
        }
      );

      setMessage("");
    } catch (err) {
      console.error("Failed to send message:", err);
      setError("Message could not be sent.");
    } finally {
      setSending(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-[60vh] bg-slate-50 px-4 py-10">
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-500 shadow-sm">
          Loading...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[60vh] bg-slate-50 px-4 py-10">
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#12345A]">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.8}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 10h8M8 14h5m-8 6 3.5-3H17a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v10a3 3 0 0 0 1 3Z"
              />
            </svg>
          </div>
          <h1 className="text-lg font-semibold text-[#12345A]">
            Chat
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            You must sign in to use chat.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-80px)] bg-slate-50 px-4 py-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-5">
          <h1 className="text-2xl font-bold text-[#12345A]">
            Chat
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Continue your conversation here.
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
            <div>
              <h2 className="font-semibold text-[#12345A]">
                Conversation
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Messages update in real time.
              </p>
            </div>

            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-[#12345A]">
              {messages.length} messages
            </span>
          </div>

          <div className="h-96 overflow-y-auto bg-slate-50 p-4 sm:p-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-[#12345A]">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-7 w-7"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.7}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M8 10h8M8 14h5m-8 6 3.5-3H17a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v10a3 3 0 0 0 1 3Z"
                    />
                  </svg>
                </div>
                <p className="font-medium text-slate-700">
                  No messages yet.
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Write the first message to start the conversation.
                </p>
              </div>
            ) : (
              messages.map((m) => {
                const ownMessage = m.gonderenId === user.uid;

                return (
                  <div
                    key={m.id}
                    className={`mb-4 flex ${
                      ownMessage ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[75%] ${
                        ownMessage
                          ? "rounded-br-md bg-[#12345A] text-white"
                          : "rounded-bl-md border border-slate-200 bg-white text-slate-800"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                        {m.mesaj}
                      </p>

                      <p
                        className={`mt-2 text-right text-[11px] ${
                          ownMessage
                            ? "text-blue-100"
                            : "text-slate-400"
                        }`}
                      >
                        {m.zaman?.toDate?.().toLocaleString?.("en-GB") || "-"}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {error && (
            <div className="mx-4 mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form
            onSubmit={handleSend}
            className="flex gap-2 border-t border-slate-100 bg-white p-4"
          >
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write a message..."
              className="min-w-0 flex-grow rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#12345A] focus:bg-white focus:ring-2 focus:ring-blue-100"
            />

            <button
              type="submit"
              disabled={!message.trim() || sending}
              className="shrink-0 rounded-xl bg-[#12345A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#1b4777] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? "Sending..." : "Send"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
