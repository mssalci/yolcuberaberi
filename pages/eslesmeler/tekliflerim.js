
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
      // Önce sohbet mesajlarını sil.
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

      // Ardından eşleşmeyi sil.
      await deleteDoc(doc(db, "eslesmeler", eslesmeId));

      // Son olarak teklifi sil.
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

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">Tekliflerim</h1>

      {yukleniyor ? (
        <p>Yükleniyor...</p>
      ) : eslesmeler.length === 0 ? (
        <p>Henüz teklifin yok.</p>
      ) : (
        <ul className="space-y-4">
          {eslesmeler.map((e) => (
            <li
              key={e.id}
              className="border p-4 rounded bg-white shadow space-y-2"
            >
              {e.tip === "talep" && e.talep ? (
  <>
    <p className="font-semibold">
      Talep Başlık: {e.talep.baslik || "-"}
    </p>
    <p className="text-sm text-gray-600">
      Talep Açıklama: {e.talep.aciklama || "-"}
    </p>
  </>
) : e.tip === "yolculuk" && e.yolculuk ? (
  <>
    <p className="font-semibold">
      Yolculuk: {e.yolculuk.kalkis || "-"} → {e.yolculuk.varis || "-"}
    </p>
    <p className="text-sm text-gray-600">
      Yolculuk Tarihi: {e.yolculuk.tarih || "-"}
    </p>
    <p className="text-sm text-gray-600">
      Yolculuk Notu: {e.yolculuk.not || "-"}
    </p>
  </>
) : (
  <p>İlgili talep veya yolculuk bilgisi bulunamadı.</p>
)}

              {e.teklif && (
                <>
                  <p className="text-sm text-gray-600">
                    Teklif Fiyatı: ₺{e.teklif.fiyat}
                  </p>
                  <p className="text-sm text-gray-600">
                    Teklif Notu: {e.teklif.not || "-"}
                  </p>

                  <div className="flex flex-wrap gap-4 pt-2">
                    <Link
                      href={`/eslesmeler/tekliflerim/${e.teklif.id}`}
                      className="text-blue-600 underline"
                    >
                      Teklif Detayı
                    </Link>

                    <Link
                      href={`/chat/${e.id}`}
                      className="text-green-600 underline"
                    >
                      Mesajlaş
                    </Link>

                    <button
                      onClick={() => eslesmeSil(e.id, e.teklif.id)}
                      className="text-red-600 underline"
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
    </main>
  );
}
