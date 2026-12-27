
import { useEffect, useState } from "react";
import { auth, db } from "../../firebase/firebaseConfig";
import {
  collection,
  getDocs,
  query,
  where,
  doc,
  getDoc,
  deleteDoc,
} from "firebase/firestore";
import Link from "next/link";
import GirisUyari from "../../components/GirisUyari";

export default function Tekliflerim() {
  const [eslesmeler, setEslesmeler] = useState([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [user, setUser] = useState(null);
  const [kontrolEdildi, setKontrolEdildi] = useState(false);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((usr) => {
      setUser(usr);
      setKontrolEdildi(true);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const fetchEslesmeler = async () => {
      if (!user) {
        setYukleniyor(false);
        return;
      }

      setYukleniyor(true);

      try {
        const tekliflerSnap = await getDocs(
          query(
            collection(db, "teklifler"),
            where("teklifVerenId", "==", user.uid)
          )
        );

        const eslesmelerArr = [];

        for (const teklifDoc of tekliflerSnap.docs) {
          const teklifData = teklifDoc.data();

          const esSnap = await getDocs(
            query(
              collection(db, "eslesmeler"),
              where("teklifId", "==", teklifDoc.id)
            )
          );

          for (const esDoc of esSnap.docs) {
            const esData = esDoc.data();

            const talepId = esData.talepId || teklifData.talepId;
            const yolculukId = esData.yolculukId || teklifData.yolculukId;

            const talepDoc = talepId
              ? await getDoc(doc(db, "talepler", talepId))
              : null;

            const yolculukDoc = yolculukId
              ? await getDoc(doc(db, "yolculuklar", yolculukId))
              : null;

            eslesmelerArr.push({
              id: esDoc.id,
              tip: talepId
                ? "talep"
                : yolculukId
                ? "yolculuk"
                : "bilinmiyor",

              talep: talepDoc?.exists()
                ? { id: talepDoc.id, ...talepDoc.data() }
                : null,

              yolculuk: yolculukDoc?.exists()
                ? { id: yolculukDoc.id, ...yolculukDoc.data() }
                : null,

              teklif: { id: teklifDoc.id, ...teklifData },
            });
          }
        }

        setEslesmeler(eslesmelerArr);
      } catch (error) {
        console.error("Eşleşmeler alınırken hata:", error);
      } finally {
        setYukleniyor(false);
      }
    };

    fetchEslesmeler();
  }, [user]);

  const eslesmeSil = async (eslesmeId, teklifId) => {
    if (
      !confirm(
        "Bu eşleşmeyi, mesajlarını ve ilişkili teklif verisini silmek istediğinize emin misiniz?"
      )
    ) {
      return;
    }

    try {
      const mesajlarQuery = collection(
        db,
        "chat",
        eslesmeId,
        "messages"
      );

      const mesajlarSnap = await getDocs(mesajlarQuery);

      for (const mesajDoc of mesajlarSnap.docs) {
        await deleteDoc(mesajDoc.ref);
      }

      await deleteDoc(doc(db, "eslesmeler", eslesmeId));

      if (teklifId) {
        await deleteDoc(doc(db, "teklifler", teklifId));
      }

      setEslesmeler((prev) =>
        prev.filter((e) => e.id !== eslesmeId)
      );

      alert("Eşleşme, mesajları ve teklif silindi.");
    } catch (err) {
      console.error("Silme hatası:", err);
      alert("Silme işlemi sırasında hata oluştu.");
    }
  };

  if (!kontrolEdildi) return null;
  if (!user) return <GirisUyari />;

  const cardStyle =
    "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3";

  const infoStyle =
    "rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm text-slate-700";

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 rounded-2xl bg-[#12345A] p-6 text-white shadow-md">
          <h1 className="text-2xl font-bold">Tekliflerim</h1>
          <p className="mt-2 text-sm text-blue-100">
            Verdiğiniz teklifleri, eşleşmeleri ve mesajlaşmaları buradan takip edebilirsiniz.
          </p>
        </div>

        {yukleniyor ? (
          <div className="rounded-2xl bg-white p-8 text-center text-slate-500 shadow-sm">
            Yükleniyor...
          </div>
        ) : eslesmeler.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-500">
            Henüz teklifin yok.
          </div>
        ) : (
          <ul className="space-y-4">
            {eslesmeler.map((e) => (
              <li key={e.id} className={cardStyle}>
                {e.tip === "talep" && e.talep ? (
                  <>
                    <div className="border-b border-slate-100 pb-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                        Talep
                      </p>
                      <h2 className="mt-1 text-lg font-bold text-[#12345A]">
                        {e.talep.baslik || "-"}
                      </h2>
                    </div>

                    <div className={infoStyle}>
                      <p className="mb-1 font-semibold text-slate-500">
                        Talep Açıklaması
                      </p>
                      <p>{e.talep.aciklama || "-"}</p>
                    </div>
                  </>
                ) : e.tip === "yolculuk" && e.yolculuk ? (
                  <>
                    <div className="border-b border-slate-100 pb-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                        Yolculuk
                      </p>
                      <h2 className="mt-1 text-lg font-bold text-[#12345A]">
                        {e.yolculuk.kalkis || "-"} → {e.yolculuk.varis || "-"}
                      </h2>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className={infoStyle}>
                        <p className="mb-1 font-semibold text-slate-500">
                          Yolculuk Tarihi
                        </p>
                        <p>{e.yolculuk.tarih || "-"}</p>
                      </div>

                      <div className={infoStyle}>
                        <p className="mb-1 font-semibold text-slate-500">
                          Yolculuk Notu
                        </p>
                        <p>{e.yolculuk.not || "-"}</p>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-slate-500">
                    İlgili talep veya yolculuk bilgisi bulunamadı.
                  </p>
                )}

                {e.teklif && (
                  <>
                    <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                      <p className="mb-2 font-semibold text-[#12345A]">
                        Teklif Bilgileri
                      </p>
                      <div className="space-y-1 text-sm text-slate-700">
                        <p>
                          <span className="font-semibold">Teklif Fiyatı:</span>{" "}
                          ₺{e.teklif.fiyat}
                        </p>
                        <p>
                          <span className="font-semibold">Teklif Notu:</span>{" "}
                          {e.teklif.not || "-"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                      <Link
                        href={`/eslesmeler/tekliflerim/${e.teklif.id}`}
                        className="rounded-lg bg-[#12345A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1b4777]"
                      >
                        Teklif Detayı
                      </Link>

                      <Link
                        href={`/chat/${e.id}`}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
                      >
                        Mesajlaş
                      </Link>

                      <button
                        onClick={() => eslesmeSil(e.id, e.teklif.id)}
                        className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                      >
                        Eşleşmeyi ve Teklifi Sil
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
