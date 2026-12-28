import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { auth, db } from "../../firebase/firebaseConfig";
import {
  doc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  serverTimestamp,
  deleteDoc,
  writeBatch,
} from "firebase/firestore";

export default function TalepDetay() {
  const router = useRouter();
  const { id } = router.query;

  const [talep, setTalep] = useState(null);
  const [fiyat, setFiyat] = useState("");
  const [not, setNot] = useState("");
  const [tarih, setTarih] = useState("");
  const [loading, setLoading] = useState(false);
  const [talepLoading, setTalepLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(true);
  const [eslesmeler, setEslesmeler] = useState([]);
  const [user, setUser] = useState(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [talepSahibiAdSoyad, setTalepSahibiAdSoyad] = useState("");

  const now = new Date();
  const todayStr = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      setUser(currentUser);
      setEmailVerified(currentUser?.emailVerified === true);
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!router.isReady || !id) return;

    let cancelled = false;

    const fetchTalep = async () => {
      setTalepLoading(true);

      try {
        const talepSnap = await getDoc(doc(db, "talepler", id));

        if (!talepSnap.exists()) {
          if (!cancelled) setTalep(null);
          return;
        }

        const talepData = {
          id: talepSnap.id,
          ...talepSnap.data(),
        };

        if (cancelled) return;

        setTalep(talepData);

        if (talepData.kullaniciId) {
          const kullaniciSnap = await getDoc(
            doc(db, "kullanicilar", talepData.kullaniciId)
          );

          if (!cancelled) {
            setTalepSahibiAdSoyad(
              kullaniciSnap.exists()
                ? kullaniciSnap.data().adSoyad || "Bilinmiyor"
                : "Bilinmiyor"
            );
          }
        }
      } catch (error) {
        console.error("Talep alınamadı:", error);
        if (!cancelled) setTalep(null);
      } finally {
        if (!cancelled) setTalepLoading(false);
      }
    };

    fetchTalep();

    return () => {
      cancelled = true;
    };
  }, [router.isReady, id]);

  useEffect(() => {
    if (!router.isReady || !id) return;

    let cancelled = false;

    const fetchEslesmeler = async () => {
      try {
        const q = query(
          collection(db, "eslesmeler"),
          where("talepId", "==", id)
        );

        const snapshot = await getDocs(q);
        const data = [];

        for (const docSnap of snapshot.docs) {
          const eslesme = docSnap.data();
          let teklifData = null;

          if (eslesme.teklifId) {
            const teklifSnap = await getDoc(
              doc(db, "teklifler", eslesme.teklifId)
            );

            if (teklifSnap.exists()) {
              teklifData = teklifSnap.data();
            }
          }

          data.push({
            id: docSnap.id,
            ...eslesme,
            teklif: teklifData,
          });
        }

        if (!cancelled) setEslesmeler(data);
      } catch (error) {
        console.error("Eşleşmeler alınamadı:", error);
      }
    };

    fetchEslesmeler();

    return () => {
      cancelled = true;
    };
  }, [router.isReady, id]);

  const handleTeklifVer = async (e) => {
    e.preventDefault();

    if (loading) return;

    const currentUser = auth.currentUser;

    if (!currentUser) {
      alert("Teklif verebilmek için giriş yapmalısınız.");
      return;
    }

    try {
      setLoading(true);

      await currentUser.reload();

      const refreshedUser = auth.currentUser;

      if (!refreshedUser || !refreshedUser.emailVerified) {
        setUser(refreshedUser || null);
        setEmailVerified(false);
        alert(
          "Teklif verebilmek için önce e-posta adresinizi doğrulamanız gerekiyor."
        );
        return;
      }

      await refreshedUser.getIdToken(true);

      setUser(refreshedUser);
      setEmailVerified(true);

      if (!talep) {
        alert("Talep bilgisi henüz yüklenmedi.");
        return;
      }

      if (talep.kullaniciId === refreshedUser.uid) {
        alert("Kendi talebinize teklif veremezsiniz.");
        return;
      }

      const teklifFiyati = Number(fiyat);

      if (!Number.isFinite(teklifFiyati) || teklifFiyati <= 0) {
        alert("Lütfen geçerli ve sıfırdan büyük bir teklif fiyatı girin.");
        return;
      }

      if (!tarih) {
        alert("Lütfen teslim tarihi seçin.");
        return;
      }

      if (tarih < todayStr) {
        alert("Teslim tarihi bugünden önce olamaz.");
        return;
      }

      const teklifQuery = query(
        collection(db, "teklifler"),
        where("teklifVerenId", "==", refreshedUser.uid)
      );

      const teklifSnapshot = await getDocs(teklifQuery);

      if (!teklifSnapshot.empty) {
        alert(
          "Zaten başka bir talep veya yolculuğa teklif verdiniz. Yeni teklif veremezsiniz."
        );
        return;
      }

      const mevcutTeklifVarMi = eslesmeler.some(
        (eslesme) => eslesme.teklifVerenId === refreshedUser.uid
      );

      if (mevcutTeklifVarMi) {
        alert("Bu talebe zaten bir teklif verdiniz.");
        return;
      }

      const batch = writeBatch(db);
      const teklifRef = doc(collection(db, "teklifler"));
      const eslesmeRef = doc(collection(db, "eslesmeler"));

      batch.set(teklifRef, {
        talepId: talep.id,
        teklifVerenId: refreshedUser.uid,
        fiyat: teklifFiyati,
        not: not.trim(),
        tarih,
        olusturmaZamani: serverTimestamp(),
      });

      batch.set(eslesmeRef, {
        talepId: talep.id,
        teklifId: teklifRef.id,
        teklifVerenId: refreshedUser.uid,
        talepSahibiId: talep.kullaniciId,
        olusturmaZamani: serverTimestamp(),
      });

      await batch.commit();

      try {
        const idToken = await refreshedUser.getIdToken();

        const response = await fetch("/api/teklif-bildir", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            offerId: teklifRef.id,
          }),
        });

        if (!response.ok) {
          console.error(
            "Teklif e-posta bildirimi gönderilemedi:",
            await response.text()
          );
        }
      } catch (notificationError) {
        console.error("E-posta bildirim hatası:", notificationError);
      }

      alert("Teklif ve eşleşme başarıyla oluşturuldu.");

      setFiyat("");
      setNot("");
      setTarih("");

      router.reload();
    } catch (error) {
      console.error("Teklif oluşturma hatası:", error);

      if (error.code === "permission-denied") {
        alert(
          "İşlem için yetkiniz bulunmuyor. E-posta doğrulamanızı ve hesabınızı kontrol edin."
        );
      } else {
        alert("Bir hata oluştu. Lütfen tekrar deneyin.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleTalepSil = async () => {
    const currentUser = auth.currentUser;

    if (
      !currentUser ||
      !talep ||
      talep.kullaniciId !== currentUser.uid
    ) {
      alert("Bu talebi silme yetkiniz bulunmuyor.");
      return;
    }

    const onay = confirm(
      "Talebi, teklifleri, eşleşmeleri ve mesajları silmek istediğinize emin misiniz?"
    );

    if (!onay) return;

    try {
      setLoading(true);

      const eslesmeQuery = query(
        collection(db, "eslesmeler"),
        where("talepId", "==", talep.id)
      );

      const eslesmeSnap = await getDocs(eslesmeQuery);

      for (const eslesmeDoc of eslesmeSnap.docs) {
        const mesajQuery = collection(
          db,
          "chat",
          eslesmeDoc.id,
          "messages"
        );

        const mesajSnap = await getDocs(mesajQuery);

        for (const mesajDoc of mesajSnap.docs) {
          await deleteDoc(mesajDoc.ref);
        }

        await deleteDoc(eslesmeDoc.ref);
      }

      const tekliflerQuery = query(
        collection(db, "teklifler"),
        where("talepId", "==", talep.id)
      );

      const tekliflerSnap = await getDocs(tekliflerQuery);

      for (const teklifDoc of tekliflerSnap.docs) {
        await deleteDoc(teklifDoc.ref);
      }

      await deleteDoc(doc(db, "talepler", talep.id));

      alert("Talep, teklifleri, eşleşmeleri ve mesajları silindi.");
      router.push("/talepler");
    } catch (error) {
      console.error("Talep silme hatası:", error);

      if (error.code === "permission-denied") {
        alert("Silme işlemi için yetkiniz bulunmuyor.");
      } else {
        alert(
          "Silme işlemi sırasında hata oluştu. Bazı kayıtlar silinmiş olabilir."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const kullaniciTalepSahibiMi =
    !!user && !!talep && talep.kullaniciId === user.uid;

  const dogrulanmisKullaniciMi = emailVerified === true;

  if (!router.isReady || authLoading || talepLoading) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
        <p className="text-slate-600">Yükleniyor...</p>
      </main>
    );
  }

  if (!talep) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-10">
        <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-sm p-8 text-center">
          <p className="text-slate-600">Talep bulunamadı.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 md:py-10">
      <div className="max-w-3xl mx-auto space-y-6">
        <section className="bg-[#12345A] text-white rounded-2xl p-6 md:p-8 shadow-sm">
          <p className="text-sm text-blue-200 mb-2">
            ALONGET Yolcu Beraberi
          </p>
          <h1 className="text-2xl md:text-3xl font-bold break-words">
            {talep.baslik}
          </h1>
          <p className="text-blue-100 mt-3 text-sm">
            Talep detayları
          </p>
        </section>

        <section className="bg-white rounded-2xl shadow-sm p-5 md:p-6">
          <h2 className="text-lg font-semibold text-[#12345A] mb-3">
            Talep Açıklaması
          </h2>

          <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
            {talep.aciklama}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-1">Ülke / Şehir</p>
              <p className="font-medium text-slate-800">
                {talep.ulke || "-"}
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-1">Tarih</p>
              <p className="font-medium text-slate-800">
                {talep.tarih?.toDate?.().toLocaleDateString("tr-TR") || "-"}
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-1">Bütçe</p>
              <p className="font-medium text-slate-800">
                {talep.butce || "-"}
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-1">Talep Sahibi</p>
              <p className="font-medium text-slate-800">
                {talepSahibiAdSoyad || "-"}
              </p>
            </div>
          </div>

          {kullaniciTalepSahibiMi && (
            <button
              onClick={handleTalepSil}
              disabled={loading}
              className="mt-6 border border-red-200 text-red-600 px-5 py-2.5 rounded-xl hover:bg-red-50 disabled:opacity-50 transition"
            >
              {loading ? "Siliniyor..." : "Talebi Sil"}
            </button>
          )}
        </section>

        {user && dogrulanmisKullaniciMi && !kullaniciTalepSahibiMi && (
          <section className="bg-white rounded-2xl shadow-sm p-5 md:p-6">
            <h2 className="text-lg font-semibold text-[#12345A] mb-4">
              Teklif Ver
            </h2>

            <form onSubmit={handleTeklifVer} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Fiyat (₺)
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={fiyat}
                  onChange={(e) => setFiyat(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Teslim Tarihi
                </label>
                <input
                  type="date"
                  value={tarih}
                  onChange={(e) => setTarih(e.target.value)}
                  min={todayStr}
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Not
                </label>
                <textarea
                  value={not}
                  onChange={(e) => setNot(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  rows={3}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto bg-[#12345A] text-white px-6 py-3 rounded-xl hover:bg-[#1b4778] disabled:opacity-50 transition font-medium"
              >
                {loading ? "Gönderiliyor..." : "Teklif Ver"}
              </button>
            </form>
          </section>
        )}

        {user && !dogrulanmisKullaniciMi && !kullaniciTalepSahibiMi && (
          <div className="bg-blue-50 border border-blue-100 text-blue-900 p-4 rounded-xl">
            Teklif verebilmek için önce e-posta adresinizi doğrulamanız gerekiyor.
          </div>
        )}

        {!user && (
          <div className="bg-blue-50 border border-blue-100 text-blue-900 p-4 rounded-xl">
            Teklif verebilmek için giriş yapmalısınız.
          </div>
        )}

        {eslesmeler.length > 0 && kullaniciTalepSahibiMi && (
          <section className="bg-white rounded-2xl shadow-sm p-5 md:p-6">
            <h2 className="text-xl font-semibold text-[#12345A] mb-4">
              Teklif Verenler
            </h2>

            <ul className="space-y-3">
              {eslesmeler.map((eslesme) => (
                <li
                  key={eslesme.id}
                  className="border border-slate-100 rounded-xl p-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4"
                >
                  <div className="space-y-1">
                    <p className="font-semibold text-slate-800">
                      Fiyat: ₺{eslesme.teklif?.fiyat ?? "-"}
                    </p>
                    <p className="text-sm text-slate-600">
                      Teslim Tarihi: {eslesme.teklif?.tarih || "-"}
                    </p>
                    <p className="text-sm text-slate-600">
                      Not: {eslesme.teklif?.not || "-"}
                    </p>
                  </div>

                  <button
                    onClick={() => router.push(`/chat/${eslesme.id}`)}
                    className="bg-[#12345A] text-white px-4 py-2.5 rounded-xl hover:bg-[#1b4778] transition"
                  >
                    Sohbete Git
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
