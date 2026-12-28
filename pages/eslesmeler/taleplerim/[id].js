
import { useRouter } from "next/router";
import Head from "next/head";
import { useEffect, useState } from "react";
import {
  doc,
  getDoc,
  addDoc,
  collection,
  serverTimestamp,
  query,
  where,
  getDocs,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";
import { format } from "date-fns";
import { auth, db } from "../../../firebase/firebaseConfig";

export default function KayitDetay() {
  const router = useRouter();
  const { id, tur } = router.query;

  const [kayit, setKayit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [teklifler, setTeklifler] = useState([]);
  const [teklifData, setTeklifData] = useState({
    fiyat: "",
    not: "",
    tarih: "",
  });

  const handleTeklifChange = (e) => {
    setTeklifData({
      ...teklifData,
      [e.target.name]: e.target.value,
    });
  };

  const fetchTeklifler = async () => {
    const alan = tur === "yolculuk" ? "yolculukId" : "talepId";

    const q = query(
      collection(db, "teklifler"),
      where(alan, "==", id)
    );

    const querySnapshot = await getDocs(q);

    const list = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    setTeklifler(list);
  };

  const handleTeklifSubmit = async (e) => {
    e.preventDefault();

    const user = auth.currentUser;

    if (!user) {
      return alert("Lütfen giriş yapın.");
    }

    if (kayit.kullaniciId === user.uid) {
      return alert("Kendi oluşturduğunuz kayda teklif veremezsiniz.");
    }

    try {
      const teklif = {
        ...teklifData,
        kullaniciId: user.uid,
        olusturmaZamani: serverTimestamp(),
        kabulEdildi: false,
      };

      teklif[tur === "yolculuk" ? "yolculukId" : "talepId"] = id;

      await addDoc(collection(db, "teklifler"), teklif);

      alert("Teklif başarıyla gönderildi!");

      setTeklifData({
        fiyat: "",
        not: "",
        tarih: "",
      });

      fetchTeklifler();
    } catch (err) {
      alert("Teklif gönderilemedi: " + err.message);
    }
  };

  const handleTeklifKabul = async (teklif) => {
    try {
      await updateDoc(doc(db, "teklifler", teklif.id), {
        kabulEdildi: true,
        kabulZamani: serverTimestamp(),
      });

      await addDoc(collection(db, "eslesmeler"), {
        [tur === "yolculuk" ? "yolculukId" : "talepId"]: id,
        teklifId: teklif.id,
        teklifVerenId: teklif.kullaniciId,
        teklifSahibiId: kayit.kullaniciId,
        tur,
        olusturmaZamani: serverTimestamp(),
      });

      alert("Teklif kabul edildi ve eşleşme oluşturuldu.");
      fetchTeklifler();
    } catch (err) {
      alert("Hata: " + err.message);
    }
  };

  
const handleTalepSil = async () => {
  const onay = confirm(
    tur === "yolculuk"
      ? "Bu yolculuğu silmek istediğinize emin misiniz?"
      : "Bu talebi silmek istediğinize emin misiniz?"
  );

  if (!onay) return;

  try {
    const koleksiyon =
      tur === "yolculuk" ? "yolculuklar" : "talepler";

    const alan =
      tur === "yolculuk" ? "yolculukId" : "talepId";

    // İlgili teklifleri bul
    const teklifQuery = query(
      collection(db, "teklifler"),
      where(alan, "==", id)
    );

    const teklifSnapshot = await getDocs(teklifQuery);

    // İlgili eşleşmeleri bul
    const eslesmeQuery = query(
      collection(db, "eslesmeler"),
      where(alan, "==", id)
    );

    const eslesmeSnapshot = await getDocs(eslesmeQuery);

    // Tekliflere bağlı eşleşmeleri de kapsa
    const eslesmeMap = new Map();

    eslesmeSnapshot.docs.forEach((eslesmeDoc) => {
      eslesmeMap.set(eslesmeDoc.id, eslesmeDoc);
    });

    const teklifIdleri = teklifSnapshot.docs.map(
      (teklifDoc) => teklifDoc.id
    );

    for (const teklifId of teklifIdleri) {
      const q = query(
        collection(db, "eslesmeler"),
        where("teklifId", "==", teklifId)
      );

      const snapshot = await getDocs(q);

      snapshot.docs.forEach((eslesmeDoc) => {
        eslesmeMap.set(eslesmeDoc.id, eslesmeDoc);
      });
    }

    // Her eşleşmenin sohbet mesajlarını ve sohbet kaydını sil
    for (const eslesmeDoc of eslesmeMap.values()) {
      const chatRef = doc(db, "chat", eslesmeDoc.id);
      const messagesRef = collection(
        db,
        "chat",
        eslesmeDoc.id,
        "messages"
      );

      const messagesSnapshot = await getDocs(messagesRef);

      for (const messageDoc of messagesSnapshot.docs) {
        await deleteDoc(messageDoc.ref);
      }

      await deleteDoc(chatRef);
      await deleteDoc(eslesmeDoc.ref);
    }

    // İlgili teklifleri sil
    for (const teklifDoc of teklifSnapshot.docs) {
      await deleteDoc(teklifDoc.ref);
    }

    // Ana talep veya yolculuk kaydını sil
    await deleteDoc(doc(db, koleksiyon, id));

    alert(
      tur === "yolculuk"
        ? "Yolculuk ve ilişkili kayıtlar silindi."
        : "Talep ve ilişkili kayıtlar silindi."
    );

    router.push("/profil");
  } catch (err) {
    alert("Silme işlemi başarısız: " + err.message);
  }
};


  useEffect(() => {
    const fetchKayit = async () => {
      if (!id || !tur) return;

      const ref = doc(
        db,
        tur === "yolculuk" ? "yolculuklar" : "talepler",
        id
      );

      const snap = await getDoc(ref);

      if (snap.exists()) {
        setKayit({
          id: snap.id,
          ...snap.data(),
        });

        await fetchTeklifler();
      } else {
        alert("Kayıt bulunamadı.");
      }

      setLoading(false);
    };

    fetchKayit();
  }, [id, tur]);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-8">
        <div className="max-w-3xl mx-auto bg-white rounded-2xl p-6 shadow-sm text-center text-slate-600">
          Yükleniyor...
        </div>
      </main>
    );
  }

  if (!kayit) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-8">
        <div className="max-w-3xl mx-auto bg-white rounded-2xl p-6 shadow-sm text-center text-red-600">
          Kayıt bulunamadı.
        </div>
      </main>
    );
  }

  const bilgiSatiri = (baslik, deger) => (
    <div className="py-2 border-b border-slate-100 last:border-0">
      <p className="text-xs font-medium text-slate-500 mb-1">
        {baslik}
      </p>
      <p className="text-sm font-medium text-slate-800 whitespace-pre-wrap break-words">
        {deger}
      </p>
    </div>
  );

  return (
    <>
      <Head>
        <title>
          {kayit.baslik || "Yolculuk"} | ALONGET
        </title>
      </Head>

      <main className="min-h-screen bg-slate-50 px-4 py-6">
        <div className="max-w-3xl mx-auto">
          <div className="bg-[#12345A] text-white rounded-2xl p-6 mb-6 shadow-sm">
            <h1 className="text-2xl font-bold">
              {kayit.baslik || "Yolculuk Detayı"}
            </h1>
            <p className="text-blue-100 text-sm mt-2">
              Kayıt detaylarını ve teklifleri görüntüleyin.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm mb-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-[#12345A]">
                {tur === "yolculuk"
                  ? "Yolculuk Detayları"
                  : "Talep Detayları"}
              </h2>

              {auth.currentUser?.uid === kayit.kullaniciId && (
                <button
                  onClick={handleTalepSil}
                  className="shrink-0 border border-red-200 text-red-600 bg-white px-3 py-2 rounded-xl text-sm font-semibold hover:bg-red-50 transition"
                >
                  Kaydı Sil
                </button>
              )}
            </div>

            {tur === "yolculuk" ? (
              <>
                {bilgiSatiri("Kalkış", kayit.kalkis || "-")}
                {bilgiSatiri("Varış", kayit.varis || "-")}
                {bilgiSatiri("Tarih", kayit.tarih || "-")}
                {bilgiSatiri("Not", kayit.not || "-")}
              </>
            ) : (
              <>
                {bilgiSatiri("Açıklama", kayit.aciklama || "-")}
                {bilgiSatiri("Ülke", kayit.ulke || "-")}
                {bilgiSatiri(
                  "Tarih",
                  kayit.tarih?.toDate?.()
                    ? format(kayit.tarih.toDate(), "dd.MM.yyyy HH:mm")
                    : "Bilinmiyor"
                )}
              </>
            )}
          </div>

          <form
            onSubmit={handleTeklifSubmit}
            className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm mb-8 space-y-4"
          >
            <div>
              <h2 className="text-lg font-bold text-[#12345A]">
                Teklif Ver
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Teklif bilgilerinizi aşağıdan iletebilirsiniz.
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Fiyat
              </label>
              <input
                type="text"
                name="fiyat"
                value={teklifData.fiyat}
                onChange={handleTeklifChange}
                placeholder="Fiyat"
                className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Not
              </label>
              <input
                type="text"
                name="not"
                value={teklifData.not}
                onChange={handleTeklifChange}
                placeholder="Not"
                className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Teslim Tarihi
              </label>
              <input
                type="date"
                name="tarih"
                value={teklifData.tarih}
                onChange={handleTeklifChange}
                className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full bg-[#12345A] text-white font-semibold px-5 py-3 rounded-xl hover:bg-[#1b4778] transition"
            >
              Teklif Gönder
            </button>
          </form>

          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-[#12345A]">
                Gelen Teklifler
              </h2>
              <span className="text-sm text-slate-500">
                {teklifler.length} teklif
              </span>
            </div>

            {teklifler.length === 0 && (
              <div className="bg-white rounded-2xl p-6 shadow-sm text-center text-slate-500">
                Henüz teklif yok.
              </div>
            )}

            <div className="space-y-4">
              {teklifler.map((teklif) => (
                <div
                  key={teklif.id}
                  className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm"
                >
                  <div className="bg-blue-50 rounded-xl p-4 space-y-3">
                    {bilgiSatiri("Fiyat", teklif.fiyat || "-")}
                    {bilgiSatiri("Not", teklif.not || "-")}
                    {bilgiSatiri(
                      "Teslim Tarihi",
                      teklif.tarih || "-"
                    )}
                  </div>

                  {!teklif.kabulEdildi ? (
                    <button
                      onClick={() => handleTeklifKabul(teklif)}
                      className="mt-4 w-full bg-[#12345A] text-white px-4 py-3 rounded-xl font-semibold hover:bg-[#1b4778] transition"
                    >
                      Kabul Et
                    </button>
                  ) : (
                    <div className="mt-4 bg-blue-50 border border-blue-100 rounded-xl p-3 text-sm font-semibold text-[#12345A]">
                      Bu teklif kabul edildi.
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
