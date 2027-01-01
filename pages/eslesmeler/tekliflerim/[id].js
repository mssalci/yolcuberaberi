import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { auth, db } from "../../../firebase/firebaseConfig";
import { doc, getDoc, updateDoc } from "firebase/firestore";

export default function TeklifDetay() {
  const router = useRouter();
  const { id } = router.query;

  const [teklif, setTeklif] = useState(null);
  const [fiyat, setFiyat] = useState("");
  const [not, setNot] = useState("");
  const [tarih, setTarih] = useState("");
  const [yetkili, setYetkili] = useState(false);

  const [ilgiliKayit, setIlgiliKayit] = useState(null);
  const [ilgiliKayitTipi, setIlgiliKayitTipi] = useState("");
  const [talepBaslik, setTalepBaslik] = useState("");
  const [teklifVerenAd, setTeklifVerenAd] = useState("");
  const [yolculukSahibiAd, setYolculukSahibiAd] = useState("");

  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const [asama, setAsama] = useState("Başlatılıyor");

  const todayStr = new Date().toISOString().split("T")[0];

  const tarihFormatla = (deger) => {
    if (!deger) return "-";

    if (typeof deger === "string") return deger;

    if (deger?.toDate) {
      return deger.toDate().toLocaleDateString("tr-TR");
    }

    if (deger instanceof Date) {
      return deger.toLocaleDateString("tr-TR");
    }

    return "-";
  };

  const fetchTeklif = async () => {
    if (!id) return;

    setYukleniyor(true);
    setHata("");
    setAsama("Teklif kaydı okunuyor");

    try {
      const docRef = doc(db, "teklifler", id);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        setHata("Teklif bulunamadı.");
        return;
      }

      const data = docSnap.data();

      setTeklif(data);
      setFiyat(data.fiyat?.toString() || "");
      setNot(data.not || "");
      setTarih(
        typeof data.tarih === "string" ? data.tarih : ""
      );

      setYetkili(
        !!auth.currentUser &&
        auth.currentUser.uid === data.teklifVerenId
      );

      if (data.talepId) {
        setAsama("Talep kaydı okunuyor");

        const talepRef = doc(db, "talepler", data.talepId);
        const talepSnap = await getDoc(talepRef);

        if (talepSnap.exists()) {
          const talepData = talepSnap.data();

          setIlgiliKayit(talepData);
          setIlgiliKayitTipi("Talep");
          setTalepBaslik(talepData.baslik || "Talep Başlığı");
        } else {
          setAsama("Talep kaydı bulunamadı");
        }
      } else if (data.yolculukId) {
        setAsama("Yolculuk kaydı okunuyor");

        const yolculukRef = doc(db, "yolculuklar", data.yolculukId);
        const yolculukSnap = await getDoc(yolculukRef);

        if (yolculukSnap.exists()) {
          const yolculukData = yolculukSnap.data();

          setIlgiliKayit(yolculukData);
          setIlgiliKayitTipi("Yolculuk");

          if (yolculukData.kullaniciId) {
            setAsama("Yolculuk sahibi bilgisi okunuyor");

            const sahipRef = doc(
              db,
              "kullanicilar",
              yolculukData.kullaniciId
            );

            const sahipSnap = await getDoc(sahipRef);

            if (sahipSnap.exists()) {
              setYolculukSahibiAd(
                sahipSnap.data().adSoyad || "Bilinmiyor"
              );
            }
          }
        }
      } else {
        setAsama("Teklifte talepId veya yolculukId bulunamadı");
      }

      if (data.teklifVerenId) {
        setAsama("Teklif veren bilgisi okunuyor");

        const kullaniciRef = doc(
          db,
          "kullanicilar",
          data.teklifVerenId
        );

        const kullaniciSnap = await getDoc(kullaniciRef);

        if (kullaniciSnap.exists()) {
          setTeklifVerenAd(
            kullaniciSnap.data().adSoyad || "Bilinmiyor"
          );
        }
      }

      setAsama("İşlem tamamlandı");
    } catch (error) {
      console.error("Teklif alınırken hata:", error);
      setHata(
        `Yükleme hatası: ${error.code || ""} ${error.message || ""}`
      );
      setAsama("Hata oluştu");
    } finally {
      setYukleniyor(false);
    }
  };

  useEffect(() => {
    if (router.isReady && id) {
      fetchTeklif();
    }
  }, [router.isReady, id]);

  const handleUpdate = async (e) => {
    e.preventDefault();

    if (tarih && tarih < todayStr) {
      alert("Teslim tarihi bugünden önce olamaz.");
      return;
    }

    try {
      await updateDoc(doc(db, "teklifler", id), {
        fiyat: parseFloat(fiyat),
        not: not || "",
        tarih: tarih || "",
      });

      alert("Teklif güncellendi.");
      fetchTeklif();
    } catch (error) {
      console.error("Güncelleme hatası:", error);
      alert("Teklif güncellenirken bir hata oluştu.");
    }
  };

  if (!router.isReady || yukleniyor) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-2xl mx-auto bg-white rounded-2xl p-6 shadow-sm text-slate-600">
          <p>Yükleniyor...</p>
          <p className="mt-3 text-sm text-blue-700">
            Kontrol aşaması: {asama}
          </p>
          <p className="mt-2 text-xs text-slate-400 break-all">
            Teklif ID: {id || "Henüz alınmadı"}
          </p>
        </div>
      </div>
    );
  }

  if (hata || !teklif) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-2xl mx-auto bg-white rounded-2xl p-6 shadow-sm text-red-600">
          <p>{hata || "Teklif bulunamadı."}</p>
          <p className="mt-3 text-sm text-slate-600">
            Son aşama: {asama}
          </p>
          <p className="mt-2 text-xs text-slate-400 break-all">
            Teklif ID: {id || "-"}
          </p>
        </div>
      </div>
    );
  }

  const ilgiliBaslik =
    ilgiliKayit?.baslik ||
    (ilgiliKayitTipi === "Yolculuk"
      ? `${ilgiliKayit?.kalkis || ""} → ${ilgiliKayit?.varis || ""}`
      : talepBaslik || "-");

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
    <div className="min-h-screen bg-slate-50 px-4 py-6">
      <div className="max-w-2xl mx-auto">
        <div className="bg-[#12345A] text-white rounded-2xl p-6 mb-6 shadow-sm">
          <h1 className="text-2xl font-bold">Teklif Detayı</h1>
          <p className="text-blue-100 text-sm mt-2">
            Teklif ve ilgili kayıt bilgileri
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm mb-6">
          <h2 className="text-lg font-bold text-[#12345A] mb-4">
            {ilgiliKayitTipi || "İlgili Kayıt"}
          </h2>

          {bilgiSatiri("Başlık / Güzergâh", ilgiliBaslik)}

          {ilgiliKayit?.aciklama &&
            bilgiSatiri("Açıklama", ilgiliKayit.aciklama)}

          {ilgiliKayit?.kalkis &&
            bilgiSatiri("Kalkış", ilgiliKayit.kalkis)}

          {ilgiliKayit?.varis &&
            bilgiSatiri("Varış", ilgiliKayit.varis)}

          {ilgiliKayit?.tarih &&
            bilgiSatiri(
              "Yolculuk Tarihi",
              tarihFormatla(ilgiliKayit.tarih)
            )}

          {ilgiliKayit?.not &&
            bilgiSatiri("Yolculuk Notu", ilgiliKayit.not)}

          {bilgiSatiri("Teklif Veren", teklifVerenAd || "-")}

          {ilgiliKayitTipi === "Yolculuk" &&
            bilgiSatiri(
              "Yolculuk Sahibi",
              yolculukSahibiAd || "-"
            )}

          {teklif.tarih &&
            bilgiSatiri(
              "Teslim Tarihi",
              tarihFormatla(teklif.tarih)
            )}

          {teklif.kalkisUlke &&
            bilgiSatiri("Kalkış Ülkesi", teklif.kalkisUlke)}

          {teklif.varisUlke &&
            bilgiSatiri("Varış Ülkesi", teklif.varisUlke)}

          {teklif.tahminiTarih &&
            bilgiSatiri(
              "Tahmini Geliş Tarihi",
              tarihFormatla(teklif.tahminiTarih)
            )}

          {teklif.fiyat !== undefined &&
            bilgiSatiri("Teklif Fiyatı", `₺${teklif.fiyat}`)}

          {teklif.not &&
            bilgiSatiri("Teklif Notu", teklif.not)}

          {typeof teklif.mesajSayisi === "number" &&
            bilgiSatiri("Mesaj Sayısı", teklif.mesajSayisi)}
        </div>

        {yetkili ? (
          <form
            onSubmit={handleUpdate}
            className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm space-y-5"
          >
            <div>
              <h2 className="text-lg font-bold text-[#12345A]">
                Teklifi Düzenle
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Teklif bilgilerinizi güncelleyebilirsiniz.
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Tarih
              </label>
              <input
                type="date"
                value={tarih}
                onChange={(e) => setTarih(e.target.value)}
                min={todayStr}
                className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Fiyat (₺)
              </label>
              <input
                type="number"
                value={fiyat}
                onChange={(e) => setFiyat(e.target.value)}
                className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Not
              </label>
              <textarea
                value={not}
                onChange={(e) => setNot(e.target.value)}
                className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
                rows={4}
              />
            </div>

            <button
              type="submit"
              className="w-full bg-[#12345A] text-white font-semibold px-5 py-3 rounded-xl hover:bg-[#1b4778] transition"
            >
              Teklifi Güncelle
            </button>
          </form>
        ) : (
          <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 text-sm text-[#12345A]">
            Bu teklif size ait değil. Sadece görüntüleyebilirsiniz.
          </div>
        )}
      </div>
    </div>
  );
}



