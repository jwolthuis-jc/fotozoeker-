# Fotozoeker

Een privacyvriendelijke PWA voor iPhone en iPad. Foto's worden door de gebruiker geselecteerd en vervolgens lokaal in de browser geanalyseerd met MobileNet. Alleen verkleinde voorbeelden en herkenningslabels worden in IndexedDB bewaard.

## Lokaal starten

Start vanuit deze map een eenvoudige webserver, bijvoorbeeld:

```powershell
python -m http.server 8080
```

Open daarna `http://localhost:8080`. Op een iPhone/iPad moet de site via HTTPS worden gepubliceerd voordat installatie als betrouwbare PWA en offlinegebruik goed werken.

## iPhone/iPad

Open de gepubliceerde HTTPS-site in Safari, tik op **Deel** en kies **Zet op beginscherm**.

## Privacy en beperkingen

- Foto's verlaten het apparaat niet.
- Het herkenningsmodel wordt bij het eerste gebruik van jsDelivr gedownload.
- Een webapp kan niet zelfstandig de volledige Apple-fotobibliotheek uitlezen; de gebruiker selecteert de foto's via de systeemkiezer.
- Browseropslag kan door iOS worden verwijderd wanneer opslagruimte schaars is. De originele foto's worden nooit gewijzigd.
