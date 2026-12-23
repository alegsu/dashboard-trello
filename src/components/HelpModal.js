import React, { useState } from 'react';

export default function HelpModal({ onClose }) {
  const [activeTab, setActiveTab] = useState('guide');

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999
    }}>
      <div style={{
        background: 'var(--bg-secondary)', width: '850px', maxWidth: '95%', height: '85vh',
        borderRadius: '12px', display: 'flex', flexDirection: 'column', border: '1px solid var(--border-color)',
        boxShadow: 'var(--shadow-lg)', overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.5rem', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-primary)' }}>
          <h2 style={{ margin: 0, color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>🎓</span> Centro Assistenza
          </h2>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', fontSize: '1.5rem', cursor: 'pointer' }}>×</button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border-color)' }}>
          <button 
            onClick={() => setActiveTab('guide')}
            style={{ 
              flex: 1, padding: '1rem', border: 'none', background: activeTab === 'guide' ? 'var(--bg-secondary)' : 'transparent', 
              color: activeTab === 'guide' ? 'var(--accent-primary)' : 'var(--text-secondary)',
              fontWeight: activeTab === 'guide' ? 'bold' : 'normal', borderBottom: activeTab === 'guide' ? '2px solid var(--accent-primary)' : '2px solid transparent',
              cursor: 'pointer', fontSize: '1rem'
            }}
          >
            📖 Guida Dettagliata
          </button>
          <button 
            onClick={() => setActiveTab('notes')}
            style={{ 
              flex: 1, padding: '1rem', border: 'none', background: activeTab === 'notes' ? 'var(--bg-secondary)' : 'transparent', 
              color: activeTab === 'notes' ? 'var(--accent-primary)' : 'var(--text-secondary)',
              fontWeight: activeTab === 'notes' ? 'bold' : 'normal', borderBottom: activeTab === 'notes' ? '2px solid var(--accent-primary)' : '2px solid transparent',
              cursor: 'pointer', fontSize: '1rem'
            }}
          >
            🚀 Note di Rilascio
          </button>
        </div>

        {/* Content Area */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem', position: 'relative' }}>
          
          {/* TAB: GUIDA */}
          {activeTab === 'guide' && (
            <div style={{ display: 'flex', gap: '2rem', alignItems: 'flex-start' }}>
              {/* Sidebar Menu */}
              <div style={{ flex: '0 0 200px', position: 'sticky', top: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <strong style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Indice</strong>
                <button onClick={() => scrollToSection('g-intro')} style={anchorStyle}>Introduzione</button>
                <button onClick={() => scrollToSection('g-struttura')} style={anchorStyle}>Struttura Dati</button>
                <button onClick={() => scrollToSection('g-flusso')} style={anchorStyle}>Flusso Kanban</button>
                <button onClick={() => scrollToSection('g-clienti')} style={anchorStyle}>Clienti & Colori</button>
                <button onClick={() => scrollToSection('g-automazioni')} style={anchorStyle}>Automazioni</button>
                <button onClick={() => scrollToSection('g-scadenze')} style={anchorStyle}>Scadenze & Notifiche</button>
                <button onClick={() => scrollToSection('g-ai')} style={anchorStyle}>Intelligenza Artificiale</button>
              </div>

              {/* Guide Content */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2rem', paddingBottom: '3rem' }}>
                
                <section id="g-intro" style={sectionStyle}>
                  <h3>Benvenuto su GestionAle</h3>
                  <p>Questo gestionale è progettato per centralizzare il lavoro del tuo team, monitorare l'avanzamento dei progetti e gestire i clienti in un unico posto. L'obiettivo è farti risparmiare tempo tramite automazioni intelligenti e un'interfaccia visiva chiara.</p>
                </section>

                <section id="g-struttura" style={sectionStyle}>
                  <h3>1. Struttura dei Dati</h3>
                  <p>Il sistema è organizzato a "scatole cinesi", dalla più grande alla più piccola:</p>
                  <ul style={ulStyle}>
                    <li><strong>Clienti:</strong> I destinatari finali del lavoro. Li gestisci nella rubrica "Clienti".</li>
                    <li><strong>Progetti:</strong> Contenitori grandi legati a un Cliente (es. "Sito Web", "Campagna Marketing"). Hanno un budget e una data di scadenza.</li>
                    <li><strong>Bacheche:</strong> Spazi di lavoro indipendenti (es. "Sviluppo Tecnico", "Creazione Contenuti").</li>
                    <li><strong>Liste (Colonne):</strong> Rappresentano gli stadi del processo (es. "Da Fare", "In Corso", "Completato").</li>
                    <li><strong>Schede (Task):</strong> Il singolo lavoro da fare. Si trovano dentro le liste e contengono checklist, commenti, allegati e assegnatari.</li>
                  </ul>
                </section>

                <section id="g-flusso" style={sectionStyle}>
                  <h3>2. Il Flusso di Lavoro (Kanban)</h3>
                  <p>La vista principale ("Kanban") ti mostra tutte le bacheche contemporaneamente sotto forma di righe orizzontali divise per cliente.</p>
                  <ul style={ulStyle}>
                    <li><strong>Spostare le schede:</strong> Clicca e tieni premuto su una scheda per trascinarla da una colonna all'altra (es. da "Da Fare" a "In Corso").</li>
                    <li><strong>Dettagli Scheda:</strong> Clicca su una scheda per aprirla. Qui potrai aggiungere descrizioni, assegnare collaboratori, inserire la data di scadenza e creare <em>Checklist</em> a due livelli (task e sotto-task).</li>
                    <li><strong>Rinomina Rapida:</strong> All'interno della scheda, puoi cliccare direttamente sul titolo in alto per rinominarla senza dover usare pulsanti "Modifica".</li>
                  </ul>
                </section>

                <section id="g-clienti" style={sectionStyle}>
                  <h3>3. Clienti & Colori Orizzontali</h3>
                  <p>Nella scheda "Clienti" puoi gestire l'anagrafica. Una funzionalità chiave è l'assegnazione di un <strong>Colore Univoco</strong> al cliente.</p>
                  <ul style={ulStyle}>
                    <li>Quando assegni una scheda a un Cliente, l'intera "riga" orizzontale in cui si trova quella scheda nella vista Kanban prenderà il colore di quel cliente in modo semi-trasparente.</li>
                    <li>Questo ti permette di avere una percezione visiva immediata di <em>chi</em> è il committente di ciascun task guardando il tabellone.</li>
                  </ul>
                </section>

                <section id="g-automazioni" style={sectionStyle}>
                  <h3>4. Automazioni Attive</h3>
                  <p>Il gestionale lavora per te in background:</p>
                  <ul style={ulStyle}>
                    <li><strong>Sincronizzazione Checklist:</strong> Se sposti una scheda nella colonna "Fatto" (o "Completato", "Done"), tutte le checklist al suo interno verranno spuntate automaticamente. Viceversa, se completi manualmente tutte le checklist di una scheda, essa viaggerà da sola verso la colonna "Fatto".</li>
                    <li><strong>Archiviazione Notturna:</strong> Ogni notte, il sistema verifica le schede. Se una scheda si trova nella colonna "Fatto" da oltre 7 giorni, viene nascosta dalla bacheca principale per non fare confusione. Puoi sempre recuperarla (o eliminarla) dalla vista "Impostazioni &gt; Archivio Storico".</li>
                  </ul>
                </section>

                <section id="g-scadenze" style={sectionStyle}>
                  <h3>5. Scadenze e Notifiche (@Menzioni)</h3>
                  <p>Non perderti nessuna scadenza o comunicazione:</p>
                  <ul style={ulStyle}>
                    <li><strong>Rosso Lampeggiante:</strong> Se una scheda ha una scadenza vicina (meno di 24 ore) o è già scaduta, e NON si trova nella colonna "Fatto", la data sulla scheda lampeggerà di rosso.</li>
                    <li><strong>@Menzioni:</strong> Quando scrivi un commento in una scheda, digita <code>@</code> seguito dal nome di un collega. Riceverà immediatamente un'email con un link per aprire la scheda e risponderti.</li>
                    <li><strong>Notifiche Generali:</strong> Dal pannello Impostazioni, ogni utente può scegliere se ricevere email quando viene assegnato a un task, a una lista intera o per il riepilogo giornaliero (che arriva al mattino).</li>
                  </ul>
                </section>

                <section id="g-ai" style={sectionStyle}>
                  <h3>6. Intelligenza Artificiale</h3>
                  <p>GestionAle include assistenti AI per velocizzare i processi (attivabili dalle Impostazioni):</p>
                  <ul style={ulStyle}>
                    <li><strong>Generatore Checklist:</strong> Chiedi all'AI di spezzare un task complesso in sotto-task semplicemente descrivendolo nella scheda.</li>
                    <li><strong>Status Report:</strong> Nella vista Progetti, l'AI può leggere tutte le schede e generare un rapporto discorsivo professionale per il cliente.</li>
                    <li><strong>Lettura Documenti:</strong> Puoi caricare un file PDF o Excel. L'AI leggerà il contenuto e creerà automaticamente una scheda super-dettagliata con le checklist necessarie ad evadere la richiesta del documento.</li>
                  </ul>
                </section>

              </div>
            </div>
          )}

          {/* TAB: NOTE RILASCIO */}
          {activeTab === 'notes' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', paddingBottom: '2rem' }}>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>✨ v2.77.2 — Caption Caroselli Video/Reel &amp; QA Multilingua su Immagini</h4>
                <ul style={noteUlStyle}>
                  <li>🧩 <strong>Recupero Caption da Post Padre (Caroselli Video/Reel):</strong> I video/Reel multipli appartenenti allo stesso post vengono ora raggruppati in un&apos;unica scheda recuperando automaticamente la caption reale dal post padre su Meta Graph API (evitando falsi <em>Nessuna caption</em>).</li>
                  <li>🌍 <strong>Controllo AI Multilingua (IT/EN) &amp; OCR Pulito:</strong> L&apos;AI verifica ortografia, grammatica, hashtag troncati e coerenza geografica/contenutistica anche su testi e grafiche in inglese, senza generare falsi avvisi per caption vuote e deduplicando il testo OCR identico tra i frame di un video.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🎬 v2.77.1 — Supporto Reel e Video Programmati in Meta Business Manager</h4>
                <ul style={noteUlStyle}>
                  <li>🎬 <strong>Lettura Reel &amp; Video Schedulati:</strong> Il modulo <strong>🛡️ Controllo Post BM</strong> ora interroga anche l&apos;endpoint <code>/videos</code> (contenuti non ancora pubblicati/programmati in Business Suite), estraendo copertina in alta risoluzione e keyframe del video per permettere all&apos;AI di controllare sia la caption sia eventuali testi in sovrimpressione nei Reel.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🛡️ v2.77.0 — Controllo Post Schedulati Meta Business Manager (AI Testi + Immagini)</h4>
                <ul style={noteUlStyle}>
                  <li>🔌 <strong>Connessione diretta Meta Graph API:</strong> Nuovo sotto-tab <strong>🛡️ Controllo Post BM</strong> dentro <strong>Social</strong> per collegare il proprio <em>System User Token</em> di Meta Business Manager (o singoli Page Token) e caricare automaticamente tutti i post schedulati delle Pagine Facebook gestite (inclusi i cross-post FB+IG).</li>
                  <li>🧠 <strong>Analisi AI Ortografica &amp; Visiva (OCR):</strong> Ogni post schedulato viene controllato da <strong>GPT-4o Vision</strong> sia nella <strong>caption</strong> sia nel <strong>testo presente dentro tutte le immagini/caroselli</strong>, rilevando refusi, errori grammaticali, date/giorni della settimana incoerenti rispetto alla data di pubblicazione e discrepanze tra grafica e testo.</li>
                  <li>✨ <strong>Report a Semaforo &amp; Caption Pronta:</strong> Classificazione immediata (🔴 Critici, 🟡 Avvisi, 🟢 Tutto OK), anteprima zoomabile delle grafiche, testo OCR estratto, <strong>caption corretta pronta da copiare in 1 click</strong>, cache intelligente per evitare rianalisi inutili e tracciamento dei post corretti in Business Manager.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.76.1 — Stato &quot;Pubblicato&quot; e &quot;Schedulato&quot; Uniformato su Tutte le Viste</h4>
                <ul style={noteUlStyle}>
                  <li>🚀 <strong>Stato PUBBLICATO visibile ovunque:</strong> Aggiunti i badge e i pulsanti <code>🗓️ Schedulato</code> e <code>🚀 Pubblicato</code> anche nella <strong>Griglia Instagram interna</strong> (tile e pannello dettaglio) e nel <strong>Portale Cliente</strong> (con filtro dedicato <em>🚀 Pubblicati</em> e chiusura automatica dei post già online).</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🔔 v2.76.0 — Salvataggio Automatico Note Cliente, Contatore Non Lette &amp; Assegnazione Collaboratori</h4>
                <ul style={noteUlStyle}>
                  <li>✍️ <strong>Salvataggio Automatico Note Cliente (zero note perse!):</strong> Nel portale cliente ogni nota scritta viene ora salvata automaticamente in tempo reale (anche senza premere <em>Richiedi Modifiche</em>) con conferma visiva <em>✓ Nota salvata automaticamente</em>, venendo subito contrassegnata come <strong>non letta</strong> lato agenzia.</li>
                  <li>🔴 <strong>Contatore Note/Modifiche Non Lette + Segna Letta / Da Leggere:</strong> Badge rosso live su <strong>📅 Social</strong>, <strong>📋 Piano Editoriale</strong>, nel selettore clienti e su ogni scheda, con filtro dedicato <strong>🔴 Note da leggere</strong> e pulsante 1-click per segnare una nota come <em>letta</em> o rimetterla <em>da leggere</em>.</li>
                  <li>👤 <strong>Assegnazione Note a Collaboratori, Notifiche &amp; &quot;La Mia Giornata&quot;:</strong> Come per le schede Kanban, ogni nota/modifica del cliente può ora essere assegnata a un membro del team (dal Piano Editoriale, dal Calendario Multi-Cliente o dalla Griglia IG): il collaboratore riceve subito la <strong>notifica in-app + email</strong> con link diretto al cliente e vede tutte le note assegnate nella sua schermata <strong>🎯 La Mia Giornata</strong>.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🛡️ v2.75.2 — Isolamento Rigido Clienti ShinyUp / Daphlab dal Selettore Agenzia in Alto</h4>
                <ul style={noteUlStyle}>
                  <li>🏢 <strong>Separazione Totale per Agenzia (anche a livello API):</strong> I clienti <strong>ShinyUp</strong> non compaiono più in <strong>Daphlab</strong> e viceversa in <em>Piano Editoriale</em>, <em>Feed Instagram</em> e <em>Calendario Multi-Cliente</em>. Rimossi tutti gli switch interni: per cambiare agenzia si usa esclusivamente il selettore bacheca/agenzia in alto a destra (accessibile solo ai collaboratori abilitati su entrambe le realtà).</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🗓️ v2.75.1 — Calendario Multi-Cliente Unificato con Stato Preview &amp; SCHEDULATO + Fix Header Logo ShinyUp</h4>
                <ul style={noteUlStyle}>
                  <li>📅 <strong>Calendario Multi-Cliente Unificato:</strong> Mostra ora in tempo reale <strong>tutti i contenuti editoriali di tutti i clienti</strong> (con selettore multi-cliente per filtrare uno, alcuni o tutti i clienti, per brand ShinyUp/Daphlab, collaboratore o stato), completi di miniatura, drag &amp; drop per spostare le date ed etichetta ben visibile presa dal preview condiviso col cliente: <code>📝 BOZZA</code>, <code>⏳ DA CONFERMARE</code>, <code>✅ CONFERMATO</code>, <code>✏️ DA MODIFICARE</code>, <code>🗓️ SCHEDULATO</code> e <code>🚀 PUBBLICATO</code> — con aggiornamento 1-click diretto dalla scheda!</li>
                  <li>✨ <strong>Header Portale Cliente Pulito &amp; Leggibile:</strong> Rimosso il testo ridondante &quot;ShinyUp ShinyUp&quot;; ora l&apos;intestazione e il footer mostrano chiaramente <em>Tool Piano Editoriale by</em> seguito dal logo ShinyUp su badge scuro ad alto contrasto (o badge bordeaux Daphlab).</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.75.0 — Nuovo Piano Editoriale Interno, Brand ShinyUp/Daphlab sul Portale Cliente &amp; URL Diretti per Tool</h4>
                <ul style={noteUlStyle}>
                  <li>📋 <strong>Piano Editoriale Interno (alternativa completa a Google Sheet):</strong> Nuova vista <strong>📋 Piano Editoriale</strong> dentro <em>Social</em> con modalità <strong>Tabella Smart</strong> e <strong>Calendario Mensile Visuale</strong>: pulsanti rapidi per canali (<code>IG / FB / LI / TT</code>), tendine per Formato, Obiettivo, Topic e Stato, upload foto/video con 1 click, toggle ADV, link Drive, piano Stories, note interne del team, generazione bozze e traduzione EN con AI — tutto sincronizzato in tempo reale con la Griglia IG interna, l&apos;importazione da Google Sheet e il Portale Approvazione Cliente!</li>
                  <li>🎨 <strong>Portale Cliente Brandizzato ShinyUp / Daphlab:</strong> Ogni cliente può essere associato al brand <strong>ShinyUp</strong> o <strong>Daphlab</strong> (dalla Rubrica Clienti, dal Piano Editoriale o dal pannello Condividi): la pagina cliente si adatta automaticamente con barra cromatica, badge e firma agenzia dedicata.</li>
                  <li>🔗 <strong>URL Diretti per ogni Tool del Gestionale:</strong> L&apos;indirizzo nella barra del browser ora si aggiorna in tempo reale (es. <code>?tool=ped&amp;client=...</code>, <code>?tool=feed</code>, <code>?tool=crm</code>, <code>?tool=kanban&amp;board=...</code>): puoi salvare i preferiti, inviare link diretti ai colleghi, usare Indietro/Avanti e ricaricare la pagina restando esattamente dove stavi lavorando!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>✨ v2.74.2 — Tono Snello e Naturale nel Portale Approvazione Cliente</h4>
                <ul style={noteUlStyle}>
                  <li>💬 <strong>Copy più leggero e accogliente:</strong> Rimossi gli avvisi rigidi e burocratici (<em>&quot;bloccato definitivamente&quot;, &quot;azione irreversibile&quot;</em>) mantenendo invariato il blocco tecnico lato server e la registrazione di nome, giorno e ora. Ora la conferma mostra una frase chiara e snella (<em>&quot;Confermando l&apos;approvazione il contenuto passa subito in preparazione per la schedulazione&quot;</em>).</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🔧 v2.74.1 — Fix Scroll &amp; Stampa Verbale + Logo Integro nel Portale Approvazione</h4>
                <ul style={noteUlStyle}>
                  <li>📜 <strong>Scroll fluido su tutto il Portale Cliente:</strong> Abilitato lo scorrimento verticale interno (<code>100dvh</code> con barra di avanzamento fissa in alto) superando l&apos;<code>overflow: hidden</code> globale della dashboard, più stampa PDF completa di tutti i contenuti.</li>
                  <li>🏷️ <strong>Logo cliente mai tagliato:</strong> Adattato il contenitore logo nell&apos;intestazione in modalità <code>contain</code> così anche i loghi orizzontali si vedono per intero.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🔒 v2.74.0 — Portale Approvazione Cliente Blindata con Data, Ora e Blocco Definitivo</h4>
                <ul style={noteUlStyle}>
                  <li>🛡️ <strong>Portale Approvazione Dedicato (senza Feed Instagram):</strong> Il link condiviso col cliente ora apre un portale professionale dedicato alla revisione contenuto per contenuto (con barra di avanzamento, filtri <em>Da approvare / Approvati / Modifiche</em> e anteprima media ingrandibile), mentre la griglia Instagram resta strumento interno dell&apos;agenzia.</li>
                  <li>🔒 <strong>Approvazione Blindata &amp; Irreversibile:</strong> Per approvare un contenuto (o tutti i rimanenti), il cliente deve spuntare la conferma esplicita nell&apos;apposita modale. Dopo la conferma il contenuto viene <strong>bloccato anche lato server</strong>: il cliente non può più modificarlo, cambiare stato né annullare l&apos;approvazione.</li>
                  <li>📅 <strong>Registro Certificato Giorno, Orario e Referente:</strong> Ogni approvazione registra automaticamente data e ora esatte (ora italiana), nome del referente e cronologia eventi, ben visibili graficamente con timbro verde <strong>APPROVATO E BLOCCATO</strong> sia nel portale cliente (con pulsante <em>Stampa / PDF Verbale</em>) sia dentro GestionAle (con sblocco riservato solo all&apos;agenzia).</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>⚡ v2.73.2 — Fix Salvataggio Multi-Post da Google Sheet (Salvataggio a Blocchi)</h4>
                <ul style={noteUlStyle}>
                  <li>📦 <strong>Salvataggio a Blocchi nel Feed Instagram:</strong> L&apos;importazione dal Piano Editoriale salva ora i post in piccoli batch da 3 per richiesta (con barra di avanzamento), evitando il limite di payload HTTP di Vercel (4.5 MB) quando si importano decine di post contemporaneamente.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>⚡ v2.73.1 — Fix Anteprime &amp; Immagini Google Sheet su Vercel (Download Diretto Browser)</h4>
                <ul style={noteUlStyle}>
                  <li>🖼️ <strong>Fix Immagini 404 da Google Sheet su Vercel:</strong> Risolto il problema per cui le anteprime delle immagini estratte da Google Sheets restituivano <code>404</code> in produzione serverless. Ora GestionAle risolve il link diretto CORS di Google e scarica/estrae tutte le immagini direttamente nel browser in memoria — zero file temporanei, zero errori 404, anteprime istantanee e upload finale solo delle immagini compresse in JPEG HD!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.73.0 — Importazione Automatica Feed Instagram da Google Sheet &amp; Excel (.xlsx)</h4>
                <ul style={noteUlStyle}>
                  <li>📊 <strong>Compilazione Automatica da Piano Editoriale (Google Sheet o Excel):</strong> Nuovo pulsante <strong>Importa da Sheet / Sincronizza Sheet</strong> direttamente nel Feed Instagram. Incolla il link Google Sheet condiviso del cliente oppure carica un file <code>.xlsx</code>: GestionAle legge automaticamente calendario settimanale (anche multi-mese / cambio anno) e tabelle classiche, estraendo <strong>immagini incorporate nelle celle</strong>, <strong>date programmate</strong>, <strong>formato (Post / Reel)</strong>, <strong>canali IG</strong>, <strong>stato di approvazione</strong> e <strong>link Drive</strong>!</li>
                  <li>✨ <strong>Anteprima Interattiva &amp; Copy Flessibile (anche con AI):</strong> Prima di confermare puoi scegliere foglio, filtrare i post IG, invertire Post/Reel, modificare singolarmente i testi e scegliere tra <em>Testo del foglio</em>, <em>Testo + metadati (Topic/Formato/Drive)</em>, <em>Copy vuoto</em> oppure <strong>Genera bozze copy AI</strong> (anche bilingue IT/EN).</li>
                  <li>🔄 <strong>Link Sheet Salvato, Logo Automatico &amp; 3 Modalità di Sincronizzazione:</strong> Salva il link del Google Sheet direttamente sul feed del cliente per ri-sincronizzare con 1 click, imposta opzionalmente il <strong>logo estratto dal foglio</strong> come foto profilo e scegli se <em>Aggiungere in cima</em>, <em>Aggiornare per data evitando duplicati</em> o <em>Sostituire tutti i post</em>, con compressione automatica delle immagini in JPEG HD.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.72.0 — Ricerca Email con AI Web Search, Fix Analisi HTTPS &amp; Scheda Contatti in Alto</h4>
                <ul style={noteUlStyle}>
                  <li>🤖 <strong>Ricerca Email AI (stile Google AI Overview):</strong> Il recupero email LWA ora combina la scansione del sito (<em>Contatti / Privacy / Iubenda / Cloudflare</em>) con la <strong>Ricerca Web AI in tempo reale</strong> (OpenAI Web Search già attivo + supporto opzionale Gemini Google Search Grounding), riuscendo a trovare email e contatti anche per attività <strong>senza sito web</strong>, con <strong>solo pagina Facebook</strong> o che non espongono la mail sul sito!</li>
                  <li>🔒 <strong>Fix Valutazione HTTPS &amp; Link Sicuri (addio &quot;Modalità non sicura&quot;):</strong> L&apos;analizzatore ora testa <strong>sempre prima <code>https://</code></strong> (anche quando Google Places salva <code>http://</code>), gestisce correttamente le catene SSL intermedie accettate da Chrome/Safari e apre tutti i siti con link sicuri <code>https://</code>. Migliorato anche il riconoscimento di CMP italiani (<em>MyAgilePrivacy, Moove GDPR, WebToffee, PrivacyLab</em>), Partita IVA e siti responsive con CSS esterno.</li>
                  <li>📇 <strong>Contatti, Email, Sito Web e Ricerca Google in Cima alla Scheda:</strong> Spostato il blocco <em>Contatti, Sito &amp; Email</em> subito in alto nel pannello dettaglio LWA con campi rapidi modificabili per <strong>Email</strong>, <strong>Sito Web</strong> (con pulsante <em>Salva &amp; Analizza</em>) e <strong>Telefono</strong>, più ricerca 1-click <em>Web + AI</em> e <em>Cerca su Google</em>.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>✉️ v2.71.1 — Restyling Mail Sitoh!: Saluto Naturale &quot;Ciao!&quot;, Compatta e Senza Bordi</h4>
                <ul style={noteUlStyle}>
                  <li>💬 <strong>Saluto Pulito &amp; Zero Ripetizioni:</strong> Eliminato il doppio saluto &quot;Ciao Pizzeria…&quot;; la mail ora apre con un semplice e naturale <strong>&quot;Ciao!&quot;</strong> seguito direttamente da <em>&quot;Abbiamo dato un&apos;occhiata al vostro sito…&quot;</em>.</li>
                  <li>📄 <strong>Layout Essenziale, Compatto e Senza Bordi:</strong> Rimossi tutti i bordi neri, le ombre e le scatole annidate; impaginazione leggera, moderna e facilissima da leggere su qualsiasi client email e smartphone, mantenendo ben evidenti i pulsanti <strong>SÌ</strong> e <strong>No</strong>.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>📐 v2.71.0 — Interfaccia Commerciale Compatta, Professionale &amp; Massima Altezza Tabella</h4>
                <ul style={noteUlStyle}>
                  <li>📏 <strong>+200px di Spazio Verticale per le Liste:</strong> Barra Commerciale compattata su una sola riga (44px), pannelli <em>Analizza sito</em> e <em>Ricerca Places</em> richiusi di default (si aprono solo al click), barra selezione multipla che sostituisce sul posto la barra filtri senza spingere giù la tabella e intestazioni tabella fisse (<code>sticky</code>).</li>
                  <li>🎯 <strong>Estetica B2B Pulita (Stop Effetto &quot;Albero di Natale&quot;):</strong> Rimossi i blocchi multicolor e le emoji superflue dalle toolbar; palette sobria e leggibile dove il colore evidenzia solo i dati utili (score, semafori audit, stato contatto e unica azione primaria per barra).</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🛡️ v2.70.3 — Evidenza Anti-Doppione &amp; Filtro &quot;Già Contattati / Non Contattati&quot; in LWA</h4>
                <ul style={noteUlStyle}>
                  <li>✅ <strong>Evidenza Immediata sulle Righe Già Contattate (anche tra ricerche diverse!):</strong> Ogni attività già raggiunta via mail — riconosciuta per ID, indirizzo email o nome azienda anche in ricerche Google Places precedenti — mostra ora bordo colorato, sfondo dedicato e badge ben visibile accanto al nome (<code>✅ GIÀ CONTATTATO · DD/MM</code>, <code>💬 HA RISPOSTO</code>, <code>🚫 CLICK NO</code>).</li>
                  <li>🔍 <strong>Nuovo Filtro &quot;Escludi già contattati / Solo già contattati&quot;:</strong> Aggiunto sia come pillola rapida cliccabile nel riepilogo sia come menu a tendina nei filtri LWA, più avviso <code>⚠️ Già contattato</code> direttamente nel compositore Mail Sitoh! per azzerare il rischio di doppi invii.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🗓️ v2.70.2 — Fix Contatore Giorni (Oggi / Ieri / Xg fa) in Mail Sitoh! e Pipeline</h4>
                <ul style={noteUlStyle}>
                  <li>⏱️ <strong>Calcolo Giorni di Calendario Reali:</strong> Corretto il contatore che mostrava &quot;Oggi&quot; anche per email/lead del giorno precedente se erano passate meno di 24 ore esatte; ora distingue correttamente <strong>Oggi</strong>, <strong>Ieri (1g fa)</strong> e <strong>Xg fa</strong> sia nel registro <em>📬 Mail Sitoh!</em> che nei timer di colonna della <em>🤝 Pipeline</em>.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>📤 v2.70.1 — Salvataggio Automatico nella Cartella &quot;Posta Inviata&quot; del Tuo Host (IMAP APPEND)</h4>
                <ul style={noteUlStyle}>
                  <li>📂 <strong>Copia Automatica nella &quot;Posta Inviata&quot; del Server Mail:</strong> Dopo ogni invio SMTP di Sitoh!, GestionAle rileva automaticamente la cartella <code>Sent / INBOX.Sent / Posta Inviata</code> del tuo host tramite IMAP (escludendo Gmail che la salva già da solo) e vi copia il messaggio completo (<code>IMAP APPEND</code>), così ritrovi tutte le mail inviate anche nella tua webmail e su Apple Mail / Outlook!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>✨ v2.70.0 — Restyling UX Commerciale Unificato, Tool Mail Solo su Sitoh! &amp; Archivio Mail a Tab</h4>
                <ul style={noteUlStyle}>
                  <li>🔒 <strong>Tool Mail Sitoh! Nascosto su Daphlab &amp; ShinyUp:</strong> Il compositore <em>Mail Sitoh!</em>, il tab <em>📬 Mail Sitoh!</em>, <em>Server Mail</em> e i filtri mail in Pipeline ora compaiono <strong>esclusivamente nello spazio Sitoh!</strong>, lasciando Daphlab e ShinyUp puliti e focalizzati.</li>
                  <li>📦 <strong>Tab &amp; Archivio Mail Vecchie / Inviate (<code>archivedAt</code>):</strong> Nel registro <strong>📬 Mail Sitoh!</strong> trovi ora schede dedicate (<em>📋 Attive</em>, <em>💬 Risposte</em>, <em>⏳ In Attesa</em>, <em>🚫 Rifiutate / Errori</em>, <em>📦 Archiviate</em>), filtro per data (7gg / 30gg / &gt;14gg / &gt;30gg) e pulsanti 1-click per nascondere singole mail, selezionate, vecchie (&gt;14gg) o tutti i NO (ripristinabili in qualsiasi momento!).</li>
                  <li>🎨 <strong>UX Commerciale Più Chiara, Logica e Coerente:</strong> Tab ordinati secondo il funnel reale (<em>🔬 Ricerca &amp; Analisi → 🎯 Opportunità → 📬 Mail Sitoh! → 🤝 Pipeline → 📆 Appuntamenti</em>), stile grafico unificato col colore dello spazio attivo, switcher pulito in LWA tra <em>Analisi Singolo Sito</em> e <em>Ricerca Massiva Places</em> e toolbar filtri ordinata su 2 righe.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>📬 v2.69.0 — Registro Completo &quot;Mail Inviate&quot; in Commerciale (Stato, Risposte, Pipeline &amp; Export Excel)</h4>
                <ul style={noteUlStyle}>
                  <li>📋 <strong>Nuova Vista Dedicata &quot;📬 Mail Inviate&quot;:</strong> Nel modulo Commerciale trovi ora il tab dedicato con la lista completa di tutte le attività a cui è stata inviata la mail, con data/ora invio, sito, indirizzo contattato, oggetto, stato (<em>In attesa / Risposta ricevuta / Click NO / Errore</em>) e la colonna live attuale in Pipeline.</li>
                  <li>👁️ <strong>Anteprima Mail &amp; Risposta + Accesso Diretto alla Scheda Pipeline:</strong> Clicca <em>Mail</em> per rileggere il codice HTML esatto inviato e l&apos;eventuale risposta, oppure <em>🤝 Scheda</em> per aprire subito il lead in Pipeline, più pulsante <strong>🔄 Controlla Risposte (IMAP)</strong> ed export <strong>📥 Excel</strong>.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🤝 v2.68.0 — Tracciamento Automatico Completo in Pipeline (Contattati, Risposte IMAP, Click NO &amp; Invio Diretto da LWA)</h4>
                <ul style={noteUlStyle}>
                  <li>✉️ <strong>Invio Mail Sitoh! → Automaticamente in Pipeline (1° Contatto):</strong> Appena invii una mail di presentazione da LWA, l&apos;attività viene creata (o aggiornata senza duplicati) nella colonna <strong>1° Contatto</strong> della Pipeline con email, telefono, sito, data/ora invio e timer SLA attivo.</li>
                  <li>💬 <strong>Risposta IMAP → Spostamento Automatico in 🎯 Opportunità:</strong> Quando controlli le risposte in entrata (IMAP), chi risponde viene spostato automaticamente in <strong>🎯 Opportunità</strong> con l&apos;anteprima della risposta visibile direttamente sulla scheda Pipeline e nel dettaglio Lead.</li>
                  <li>🔄 <strong>Sincronizzazione Storico Pregresso:</strong> Anche le email già inviate prima di questo aggiornamento vengono allineate automaticamente nella Pipeline dello spazio senza duplicati!</li>
                  <li>🚀 <strong>Invio Diretto &quot;🤝 Invia in Pipeline&quot; da LWA + Badge &amp; Filtri Pipeline:</strong> Nuovo pulsante 1-click da LWA per mandare subito attività selezionate in Pipeline, più badge <code>✉️ Mail inviata</code> / <code>💬 Risposta!</code> / <code>🚫 Click NO</code>, contatori cliccabili e barra di ricerca/filtro direttamente in Pipeline.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>✉️ v2.67.0 — Motore Avanzato Recupero Email LWA (Multi-Pagina, Iubenda, Cloudflare &amp; Sync Pipeline)</h4>
                <ul style={noteUlStyle}>
                  <li>🕵️ <strong>Scansione Automatica Multi-Pagina &amp; Iubenda:</strong> Durante ogni analisi LWA, il motore non si ferma più alla Homepage ma esplora in parallelo <strong>Contatti</strong>, <strong>Privacy Policy</strong>, <strong>Chi siamo</strong> e le policy <strong>Iubenda</strong> (anche tramite <code>cookiePolicyId</code> incorporato), decodificando automaticamente email protette da <strong>Cloudflare (<code>data-cfemail</code>)</strong>, entità HTML (<code>antispambot</code>), <strong>JSON-LD</strong> e pattern anti-spam <code>[at]</code>.</li>
                  <li>🎯 <strong>Ranking Intelligente &amp; Separazione PEC:</strong> Le email sul dominio reale dell&apos;attività vengono sempre messe al primo posto (scartando eventuali crediti web agency del footer), mentre gli indirizzi <strong>PEC</strong> vengono separati e segnalati chiaramente con badge <code>📮 PEC</code>.</li>
                  <li>🔍 <strong>Pulsante Massivo &quot;Recupera Email&quot; + Filtro Email + KPI:</strong> Nuovo contatore <strong>✉️ Con Email</strong>, filtro rapido <em>Solo con Email / Senza Email</em> e pulsante <strong>🔍 Recupera Email</strong> per lanciare la scansione approfondita (incluse Sitemap XML, Linktree e verifica <strong>DNS MX</strong> con suggerimento 1-click <code>info@dominio.it</code>) anche sulle ricerche già fatte!</li>
                  <li>💾 <strong>Modifica Manuale Email &amp; Sync Automatico in Pipeline:</strong> Nel cassetto dettaglio puoi salvare o correggere l&apos;email al volo (o cercarla su Google in 1 click) e GestionAle la sincronizza subito anche nella scheda <strong>Opportunità / Pipeline</strong> collegata.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>📍 v2.66.3 — Fix Ricerca LWA per CAP: Eliminati i Falsi Risultati su Roma (00xxx)</h4>
                <ul style={noteUlStyle}>
                  <li>🎯 <strong>Geocodifica Automatica CAP/Città + Bounding Box Geografico Rigido:</strong> Prima di cercare le attività su Google Places, LWA risolve ora le coordinate reali e il comune/provincia del CAP (es. <code>31031 → Caerano di San Marco TV</code>) e applica un <code>locationRestriction</code> rigido sull&apos;area cercata, impedendo a Google di riempire i risultati con il centro Italia (Roma <code>00xxx</code>).</li>
                  <li>🛡️ <strong>Doppia Guardia Geografica (Distanza Haversine + Regione + CAP Reale):</strong> Rimossi i fallback che copiavano il CAP cercato su attività prive di CAP; ora vengono verificati distanza reale in km dal CAP/città, regione e filtro CAP esatto, includendo solo comuni limitrofi quando il filtro stretto è disattivo.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.66.2 — Pagina &quot;No&quot; Precompilata su <code>sitoh.it/proposta-sitoh/</code> + Parametri Dinamici &amp; API &quot;Ci ho ripensato&quot;</h4>
                <ul style={noteUlStyle}>
                  <li>🔗 <strong>Default Precompilato <code>https://sitoh.it/proposta-sitoh/</code>:</strong> Il campo link della pagina «No, non mi interessa» è ora precompilato automaticamente sia in <em>Server Mail</em> che nel <em>Compositore</em>.</li>
                  <li>✨ <strong>Parametri <code>?azienda=…&amp;sito=…&amp;token=…</code> + CORS Abilitato:</strong> Al click su «No», dopo aver inserito il lead nella colonna <strong>🚫 No</strong> della Pipeline, GestionAle fa redirect passando nome azienda, sito e token alla pagina su <code>sitoh.it</code>, e supporta chiamate esterne <code>action=reconsider</code> per spostare istantaneamente chi ci ripensa da <strong>🚫 No</strong> a <strong>🎯 Opportunità</strong>!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🛠️ v2.66.1 — Fix Destinatario &quot;A&quot; sul Pulsante SÌ + Link Pagina &quot;No&quot; Personalizzabile sul Tuo Sito</h4>
                <ul style={noteUlStyle}>
                  <li>✉️ <strong>Fix Campo &quot;A&quot; Precompilato in Gmail/Outlook:</strong> Rimosso l&apos;encoding errato di <code>@</code> (<code>%40</code>) nel link <code>mailto:</code> del pulsante verde <em>✅ SÌ, MI INTERESSA!</em>: ora il campo destinatario <strong>A</strong> compare sempre correttamente compilato con la tua email di risposta!</li>
                  <li>🔗 <strong>Link Personalizzabile per la Pagina &quot;No, non mi interessa&quot;:</strong> Aggiunto il campo dedicato sia in <em>⚙️ Server Mail</em> (default per lo spazio) sia nel compositore <em>✉️ Componi</em> per puntare a una pagina sul tuo sito (es. <code>https://www.sitoh.it/peccato</code>). Prima del redirect automatico, GestionAle registra comunque il click e inserisce il contatto nella colonna <strong>🚫 No</strong> della Pipeline!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.66.0 — Email Sitoh! SÌ/NO + Landing &quot;99 €/mese&quot; + Pipeline NO &amp; Editor HTML + Risposte IMAP Pulite</h4>
                <ul style={noteUlStyle}>
                  <li>🧹 <strong>Risposte Email IMAP Leggibili &amp; Pulite (<code>mailparser</code>):</strong> Decodifica completa MIME/UTF-8/emoji e rimozione automatica dei boundary tecnici e del testo citato (&quot;Il giorno… ha scritto:&quot;), così leggi subito solo la risposta reale del cliente!</li>
                  <li>💻 <strong>Editor Codice HTML Diretto:</strong> Nel compositore email Sitoh! puoi ora passare con un click tra <em>👁️ Anteprima Live</em> e <em>&lt;/&gt; Modifica HTML</em> per personalizzare liberamente qualsiasi parte del codice HTML prima dell&apos;invio.</li>
                  <li>✅ <strong>Due Pulsanti Evidenti SÌ / NO nella Mail Sitoh!:</strong> Grande pulsante verde <strong>✅ SÌ, MI INTERESSA!</strong> che apre al cliente la mail già precompilata con un bel «SÌ!» pronto da inviare, affiancato dal pulsante secondario <strong>❌ No, non mi interessa</strong>.</li>
                  <li>😔 <strong>Landing Pubblica Sitoh! &quot;Stai perdendo il sito a 99 €/mese&quot; + Pipeline &quot;🚫 No&quot;:</strong> Chi clicca <em>No, non mi interessa</em> atterra su una landing dedicata in perfetto stile Sitoh! che mostra cosa sta perdendo a 99 €/mese (con box di ripensamento immediato) e viene inserito automaticamente nella colonna <strong>🚫 No</strong> della Pipeline CRM! Se ci ripensa dalla landing, passa subito in <strong>🎯 Opportunità</strong>.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🛠️ v2.65.1 — Hotfix Campi Configurazione Server Mail SMTP/IMAP</h4>
                <ul style={noteUlStyle}>
                  <li>🐛 <strong>Fix Campi SMTP/IMAP che si svuotavano al volo:</strong> Risolto un loop di ricaricamento in <em>SitohEmailModal</em> causato dal callback di aggiornamento storico che sovrascriveva i campi del form server posta mentre venivano compilati o incollati.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.65.0 — Invio Email HTML Sitoh! &amp; Monitoraggio Risposte IMAP in Analisi Web (LWA)</h4>
                <ul style={noteUlStyle}>
                  <li>✉️ <strong>Email HTML Personalizzata in Stile Sitoh! (<code>www.sitoh.it</code>):</strong> Direttamente in <em>🤝 Commerciale &gt; 🔬 Analisi Web (LWA)</em> puoi ora inviare un&apos;email commerciale HTML simpatica e fedele ai criteri grafici di <strong>Sitoh!</strong> (carta calda <code>#faf8f4</code>, nero inchiostro <code>#111</code>, fumetto celeste <code>#b9d9ea</code>, CTA a pillola con ombra celeste, &quot;Tre passi. Zero sbatti.&quot; e box prezzo trasparente) con anteprima HTML live prima dell&apos;invio!</li>
                  <li>🎯 <strong>Selezione Rapida Siti Non Buoni con Email:</strong> Nuovo pulsante <code>✉️ Pronti Mail Sitoh!</code> per selezionare in 1 click i siti con email rilevata e criticità/design da migliorare (oppure invio singolo dal dossier o multiplo dalla barra selezione), inserendo in automatico nella mail il dominio e le criticità reali trovate da LWA.</li>
                  <li>⚙️ <strong>Server Email in Uscita (SMTP) &amp; in Entrata (IMAP) Configurabili per Spazio:</strong> Pannello <code>⚙️ Server Mail</code> con campi dedicati per SMTP, IMAP, identità mittente e pulsanti <em>🧪 Testa SMTP / IMAP</em>.</li>
                  <li>💬 <strong>Monitoraggio Risposte IMAP Automatico:</strong> Nuova scheda <em>📬 Inviate &amp; Risposte</em> con pulsante <code>🔄 Controlla Risposte (IMAP)</code> che controlla la casella in entrata, aggancia le risposte per thread/mittente e mostra il badge verde <code>💬 Risposta!</code> direttamente sulle righe LWA con anteprima del testo ricevuto!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🛠️ v2.64.1 — Ricerca Categorie GMB Intelligente (Plurali, Varianti &amp; Sinonimi Italiani)</h4>
                <ul style={noteUlStyle}>
                  <li>🔎 <strong>Matching Flessibile in Italiano su tutte le 3.979 Categorie GMB:</strong> Migliorato il motore di ricerca categorie in <em>🔬 Analisi Web (LWA)</em> (sia Rapida che Massiva) e <em>🎯 Opportunità</em> con riconoscimento automatico di plurali e varianti (es. digitando <em>&quot;pizzeria da asporto&quot;</em>, <em>&quot;pizzerie&quot;</em>, <em>&quot;ristoranti&quot;</em>, <em>&quot;cantieri navali&quot;</em>, <em>&quot;gelaterie&quot;</em>, <em>&quot;palestre&quot;</em> ora compaiono subito le categorie GMB ufficiali esatte come <code>Pizza da asporto</code>, <code>Pizzeria</code>, <code>Ristorante</code>, <code>Cantiere navale</code>).</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.64.0 — Nuovo Tab Sperimentale &quot;🌿 Eco AI&quot; (Impatto Ecologico Prompt AI)</h4>
                <ul style={noteUlStyle}>
                  <li>🧪 <strong>Tab Privato Sperimentale (Solo Ale):</strong> Aggiunto il nuovo simulatore <em>🌿 Eco AI</em> per stimare istantaneamente il costo ecologico di qualsiasi prompt <strong>senza elaborarlo con alcuna AI</strong> (calcolo 100% locale in tempo reale).</li>
                  <li>🤖 <strong>10 Modelli AI più popolari e recenti a confronto:</strong> <em>Gemini 2.5 Flash, GPT-4o mini, Llama 4 Maverick, GPT-4o, Claude 4 Sonnet, Gemini 2.5 Pro, DeepSeek R1, GPT-5 / o3 Reasoning, Claude 4 Opus</em> e <em>Immagine/Video AI (Midjourney / Veo / Sora)</em> con grafico comparativo istantaneo e risparmio percentuale.</li>
                  <li>💧 <strong>Unità di Misura ad Alto Impatto Visivo:</strong> Stima in tempo reale <strong>💧 Acqua evaporata</strong> (mL / Litri / bicchieri / bottigliette / docce), <strong>🐧 Ghiaccio dei Pinguini</strong> (cm²/m² di banchisa polare sciolta e habitat pinguini), <strong>🌳 Alberi &amp; CO₂</strong>, <strong>⚡ Energia</strong> (ricariche smartphone, km in auto, LED, caffè), moltiplicatore di scala (<em>1× → 100.000×</em>) e tasto <em>📋 Copia Report Impatto</em>.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.63.0 — Catalogo Completo Ufficiale di tutte le 3.979 Categorie Google My Business Italia</h4>
                <ul style={noteUlStyle}>
                  <li>📚 <strong>Tutte le 3.979 Categorie Ufficiali GMB Italia (con GCID):</strong> Integrato l&apos;intero dataset ufficiale italiano di Google Business Profile (inclusi <em>Cantiere navale</em>, <em>Fabbricanti di barche</em>, <em>Concessionario di barche</em>, <em>Fornitore di accessori nautici</em>, <em>Circolo nautico</em> e tutte le nicchie settoriali) con ricerca istantanea su nome, sinonimi e <code>gcid</code>.</li>
                  <li>✍️ <strong>Ricerca Istantanea + Inserimento Libero Sempre Disponibile:</strong> Il selettore ricercabile è ora attivo sia nella ricerca massiva LWA, sia nell&apos;analisi singolo sito, sia nel <em>🎯 Radar Opportunità</em>, con opzione esplicita <em>✍️ Usa categoria libera</em> per qualsiasi ricerca personalizzata a mano.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🛠️ v2.62.1 — Fix Falsi &quot;Sito Non Raggiungibile&quot; in LWA (SiteGround / WAF / SSL) + Ri-Analisi Rapida</h4>
                <ul style={noteUlStyle}>
                  <li>🌐 <strong>Motore Fetch Multi-Strategia Anti-Blocco:</strong> Risolto il blocco che marcava falsamente come <em>&quot;Non raggiungibile&quot;</em> molti siti italiani (in particolare ospitati su <strong>SiteGround</strong> e firewall anti-spoofing). LWA usa ora header puliti in prima battuta con fallback automatico browser, protocollo <code>HTTP ↔ HTTPS</code>, variante <code>www.</code> e recupero HTML anche in presenza di catene SSL incomplete/scadute (segnalandole correttamente nella Normativa GDPR).</li>
                  <li>🔄 <strong>Pulsante &quot;Ri-analizza KO&quot; con un Click:</strong> Nelle ricerche esistenti compare ora il tasto rapido <code>🔄 Ri-analizza KO</code> nella barra KPI (e <code>🔄 Ri-analizza</code> dentro ogni scheda) per riscansionare subito i vecchi siti falliti senza ripetere la ricerca Google Places!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.62.0 — Categorie Ufficiali Google My Business (GMB) in LWA &amp; Radar Opportunità</h4>
                <ul style={noteUlStyle}>
                  <li>📍 <strong>Selettore Ricercabile Categorie Google My Business:</strong> Nella ricerca massiva <em>🔬 Analisi Web (LWA)</em> è ora presente il catalogo ufficiale delle categorie italiane Google Business Profile (Hotel, Agriturismo, Pizzeria, Idraulico, Centro estetico, Dentista, Concessionaria auto, Cantina, ecc.), cercabili anche per sinonimi (es. digitando &quot;albergo&quot; o &quot;meccanico&quot;) con badge <code>GMB ✓</code>.</li>
                  <li>🎯 <strong>Filtro Nativo Google Places (<code>includedType</code> + Modalità Esatta):</strong> Quando selezioni una categoria GMB mappata su Google Places API, la ricerca usa nativamente il tipo ufficiale Google con opzione <em>🎯 Solo categoria GMB esatta</em> (con fallback automatico di sicurezza) e salva la categoria primaria GMB restituita da Google su ogni azienda.</li>
                  <li>📂 <strong>Badge &amp; Filtro Categorie GMB in LWA e Opportunità:</strong> Ogni riga della tabella LWA mostra ora il badge cliccabile della categoria GMB con filtro a tendina in alto, e il <em>🎯 Radar Opportunità</em> condivide lo stesso catalogo ufficiale GMB così le categorie restano sempre coerenti dall&apos;analisi fino alla Pipeline!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🛠️ v2.61.1 — Hotfix Apertura Scheda Dossier in Analisi Web (LWA)</h4>
                <ul style={noteUlStyle}>
                  <li>🐛 <strong>Fix Crash Apertura Scheda Ricerca Massiva/Singola LWA:</strong> Rimosso il residuo riferimento al selettore brand precedente nel cassetto dettaglio di <em>🔬 Analisi Web (LWA)</em> (ora allineato automaticamente allo spazio di lavoro attivo <code>🏢 Spazio</code>) e resi sicuri i campi durante la scansione live in corso.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.61.0 — Permessi Tab per Utente, CRM Isolato per Spazio di Lavoro &amp; Pipeline Semiautomatica</h4>
                <ul style={noteUlStyle}>
                  <li>🔐 <strong>Assegnazione Manuale dei Tab per Utente:</strong> In <em>⚙️ Impostazioni &gt; 👥 Gestione Team</em> l&apos;Admin può ora attivare o nascondere singolarmente ogni sezione (<em>Kanban, Social, Progetti, Clienti, Accessi, Commerciale, Management</em>) per ciascun utente con un click, lasciando invariati i profili finché non vengono personalizzati manualmente.</li>
                  <li>🏢 <strong>Area Commerciale Isolata per Spazio di Lavoro:</strong> Pipeline, Appuntamenti, Radar Opportunità e Analisi Web (LWA) sono ora completamente separati per bacheca/spazio (es. <em>Sitoh!</em>, <em>ShinyUp</em>, <em>Daphlab</em>), così ogni brand lavora solo sui propri contatti, ricerche e opportunità senza mescolamenti.</li>
                  <li>⏱️ <strong>Pipeline Semiautomatica con Timer di Colonna &amp; Ordine di Priorità:</strong> Ogni lead avvia automaticamente un timer quando entra in una colonna (es. <em>Preventivo</em>, <em>1°/2°/3° Contatto</em>) mostrando da quanti giorni è fermo e segnalando in rosso quando raggiunge la soglia di ricontatto (SLA). In ogni colonna i lead sono ordinati <strong>dal meno recente in alto</strong> per avere subito chiara la priorità.</li>
                  <li>⚙️ <strong>Colonne Pipeline Personalizzabili &amp; Fasi di Contatto:</strong> Nuovo pannello <em>Colonne &amp; Timer</em> per creare, rinominare, colorare, riordinare o eliminare colonne (incluse di serie <em>🎯 Opportunità</em>, <em>Da Contattare</em>, <em>1° Contatto</em>, <em>2° Contatto</em>, <em>3° Contatto</em>, <em>Preventivo</em>, <em>In Trattativa</em>) e impostare giorni SLA e promemoria d&apos;azione per ciascuna fase.</li>
                  <li>📆 <strong>Calendario Appuntamenti Interno:</strong> Nuovo sotto-tab <em>📆 Appuntamenti</em> nel Commerciale con vista mensile interattiva e agenda cronologica per schedulare data, ora e nota d&apos;appuntamento direttamente su ogni lead (o cliccando <code>+</code> su qualsiasi giorno del calendario).</li>
                  <li>📌 <strong>Flag Diretto &quot;In Pipeline&quot; da Opportunità → Colonna Opportunità:</strong> Nel tab <em>🎯 Opportunità</em> ogni scheda e riga dispone ora della spunta <em>In Pipeline</em> che trasferisce automaticamente l&apos;attività nella Pipeline commerciale dentro la colonna dedicata <strong>🎯 Opportunità</strong> (e non più in Lead).</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.60.0 — 5° Pilastro Estetico (Design Bello/Brutto) &amp; Score Tecnico vs Design</h4>
                <ul style={noteUlStyle}>
                  <li>🎨 <strong>Tendina &quot;Aspetto / Design del Sito&quot; nell&apos;Analisi Web &amp; Opportunità:</strong> Aggiunto il selettore rapido (<em>✨ Bello/Moderno</em>, <em>😐 Datato/Migliorabile</em>, <em>💀 Brutto/Obsoleto</em>) sia nella barra di analisi singola, sia nella tabella/dossier LWA, sia sulle card e nel modale di <em>🎯 Opportunità</em>.</li>
                  <li>📊 <strong>Impatto Diretto sullo Score Globale + Spiegazione Grafica:</strong> Un sito tecnicamente sano (es. 85/100) ma giudicato <em>Brutto</em> o <em>Datato</em> ora abbassa la <strong>Qualità Globale Sito</strong> e alza automaticamente l&apos;<strong>Opportunità Restyling</strong> (con avviso visivo esplicito <em>&quot;Tecnico OK, ma penalizzato dal Design → forte leva restyling&quot;</em>).</li>
                  <li>🔄 <strong>Sincronizzazione Automatica &amp; Nuovo Flag <code>🎨 Design brutto / non moderno</code>:</strong> Aggiornando la tendina Design nell&apos;analisi LWA si aggiornano in automatico anche il flag, la priorità, i servizi proposti e le leve commerciali nell&apos;Opportunità collegata!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.59.0 — Categorie Attività &amp; Filtro Rapido nel Radar Opportunità</h4>
                <ul style={noteUlStyle}>
                  <li>📂 <strong>Badge Categoria in Evidenza:</strong> Ogni scheda e riga in <em>🎯 Radar Opportunità</em> mostra ora il badge cliccabile della categoria attività (es. <code>📂 Pizzeria</code>, <code>📂 Carburanti</code>, <code>📂 Hotel</code>) oppure il pulsante rapido <code>+ Categoria</code> se ancora da assegnare.</li>
                  <li>🔎 <strong>Filtro Categorie con Conteggio Live:</strong> Nuovo menu a tendina <em>📂 Tutte le Categorie</em> nella barra filtri (con contatore per ogni categoria e opzione <em>Senza categoria</em>), oltre al filtro istantaneo cliccando direttamente su qualsiasi badge categoria.</li>
                  <li>✨ <strong>Autocompletamento Categorie:</strong> Quando crei o modifichi un&apos;opportunità puoi scegliere rapidamente tra le categorie già usate o i preset settoriali suggeriti per mantenere elenchi sempre puliti.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.58.1 — Fix Nome Sito &amp; Dominio Sempre Visibile in Opportunità / LWA</h4>
                <ul style={noteUlStyle}>
                  <li>🌐 <strong>Dominio Sempre Visibile (con www.):</strong> Ogni scheda e riga in <em>🎯 Opportunità</em> e <em>🔬 Analisi Web</em> mostra ora chiaramente l&apos;indirizzo del sito web (es. <code>www.bfuel.it</code>) sia sotto il titolo che sul pulsante del link.</li>
                  <li>🧠 <strong>Estrazione Intelligente Nome Brand:</strong> L&apos;analisi singola ora ignora titoli pagina generici come &quot;Home&quot;, &quot;Homepage&quot; o &quot;Benvenuto&quot;, dando priorità a <code>og:site_name</code>, al segmento reale del titolo o al dominio completo.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.58.0 — Integrazione ShinyUp LWA (Analisi Web Opportunità) nel CRM</h4>
                <ul style={noteUlStyle}>
                  <li>🔬 <strong>Nuovo Tool &quot;Analisi Web (LWA)&quot; integrato in Commerciale:</strong> Tutto il motore di analisi siti di ShinyUp LWA ora gira nativamente dentro GestionAle, con salvataggio permanente nel database e storico consultabile dal team commerciale!</li>
                  <li>⚡ <strong>Analisi Istantanea Singolo Sito per i Commerciali:</strong> Incolla qualsiasi URL nella barra in alto per ottenere in pochi secondi il dossier completo sui <strong>4 pilastri commerciali</strong> (<em>1. Normativa GDPR/Cookie/P.IVA/SSL</em>, <em>2. CMS &amp; Stack</em>, <em>3. Responsive Mobile</em>, <em>4. Aggiornamento/Copyright/Sitemap</em>), contatti/social estratti, <strong>WHOIS/Hosting/OS</strong> e le <strong>💡 Leve Commerciali</strong> pronte per la chiamata!</li>
                  <li>🗺️ <strong>Ricerca Massiva Google Places (Regione / Città / CAP):</strong> Scopri e analizza decine di aziende per tipologia e territorio con avanzamento live, arricchimento 2° livello (WHOIS + Registro Imprese) ed export Excel (<code>.xlsx</code>).</li>
                  <li>✅ <strong>Spunta Diretta → Passaggio Automatico in Opportunità:</strong> Spunta qualsiasi sito singolo (o più siti in blocco) per trasferirli subito nella sezione <em>🎯 Opportunità</em> con mappatura automatica di flag (<em>Sito vecchio, Non a norma GDPR, No HTTPS, No Social, No ADV</em>), servizi da proporre, priorità, contatti e dossier leve commerciali!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.57.0 — Nuova Sezione &quot;🎯 Opportunità&quot; nel Tab Commerciale CRM</h4>
                <ul style={noteUlStyle}>
                  <li>🎯 <strong>Radar Opportunità Commerciali:</strong> Nuovo sotto-tab dedicato in <em>🤝 Commerciale &gt; 🎯 Opportunità</em> per raccogliere tutte le potenziali aziende/attività da contattare prima che entrino in trattativa.</li>
                  <li>🚩 <strong>Flag Rapidi Sito, GDPR &amp; Social (+ Flag Personalizzati):</strong> Segnala con un click criticità e spunti come <em>🕸️ Sito vecchio</em>, <em>📱 Sito fatto male</em>, <em>⚖️ Non a norma (GDPR/Cookie)</em>, <em>🔓 No HTTPS</em>, <em>📉 Social pessimi</em>, <em>⏸️ Social fermi</em>, <em>📢 Nessuna ADV</em>, <em>🛒 E-commerce</em> o crea flag su misura.</li>
                  <li>💼 <strong>Servizi da Proporre, Link Diretti &amp; Note:</strong> Salva sito web, profilo Instagram/Facebook, contatti, priorità (🔥 Alta / 🟡 Media / 🟢 Bassa), servizi da proporre e note dettagliate, filtrabili in Vista Schede o Vista Tabella compatta.</li>
                  <li>🚀 <strong>Promozione Istantanea in Pipeline Lead:</strong> Quando sei pronto a contattare un&apos;attività, clicca <em>🚀 In Lead</em> per trasformarla automaticamente in un Lead della Pipeline commerciale portando con sé tutti i flag, i link e le note!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.56.0 — Storie in Evidenza Instagram Completamente Editabili (Testi, Copertine &amp; Slide)</h4>
                <ul style={noteUlStyle}>
                  <li>🖼️ <strong>Copertine Personalizzate per Ogni Storia in Evidenza:</strong> Carica qualsiasi immagine di copertina personalizzata per ciascuna bolla, oppure scegli liberamente icona, colore sfondo e colore icona (non più bloccate su un unico tema cromatico).</li>
                  <li>✍️ <strong>Editor Diretto al Click + Slide Interne:</strong> Clicca direttamente su qualsiasi bolla nel profilo (o sul pulsante <em>+ Nuova</em>) per modificare titolo, ordine, immagine di copertina e aggiungere slide fotografiche interne con testi e didascalie dedicate.</li>
                  <li>📱 <strong>Visualizzatore Storie Instagram 9:16:</strong> Nel link pubblico condiviso con il cliente (e nel pulsante <em>▶ Anteprima</em>) cliccando una Storia in Evidenza si apre il player verticale stile Instagram con barre di avanzamento, immagini e testi sovrapposti!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.55.0 — Editor &amp; Visualizzatore Feed Instagram Multi-Cliente con Condivisione</h4>
                <ul style={noteUlStyle}>
                  <li>📸 <strong>Nuovo Tool &quot;Feed Instagram (Visuale)&quot; per Ogni Cliente:</strong> Accessibile dalla sezione <em>📅 Social &gt; 📸 Feed Instagram</em> oppure direttamente cliccando l&apos;icona <code>📸</code> accanto a qualsiasi cliente in Rubrica o Tabella Matrice!</li>
                  <li>🎨 <strong>Anteprima Fedele all&apos;App Instagram (Chiaro &amp; Scuro):</strong> Configura per ciascun cliente foto profilo, <code>@handle</code>, categoria, bio, sito web, follower, Storie in Evidenza personalizzabili e griglia 3 colonne in formato moderno 3:4 (Post) e 9:16 (Reel).</li>
                  <li>📤 <strong>Upload Multiplo Foto &amp; Video Reel MP4:</strong> Trascina foto (ottimizzate e ridimensionate automaticamente con miniature istantanee) e video Reel MP4/MOV fino a 100MB con estrazione automatica della copertina e player video integrato!</li>
                  <li>🔀 <strong>Riordino Visuale Drag &amp; Drop (Desktop &amp; Mobile):</strong> Trascina liberamente le tessere della griglia per studiare l&apos;armonia cromatica del feed, passa da formato Post a Reel (con effetto camera drift o opzione <em>Solo Reel</em>) e imposta la data prevista di pubblicazione.</li>
                  <li>🌐 <strong>Copy Bilingue (IT + EN) con Traduzione AI:</strong> Attiva la modalità bilingue per i clienti internazionali: scrivi il copy in italiano o inglese e l&apos;AI lo traduce automaticamente mantenendo tono di voce, hashtag, emoji e paragrafi!</li>
                  <li>🔗 <strong>Link Pubblico di Condivisione &amp; Approvazione Cliente:</strong> Genera con un click un link pulito <code>/feed/...</code> senza login da inviare al cliente via WhatsApp o email, scegliendo i permessi: <em>👁️ Sola Visualizzazione</em>, <em>✅ Approva &amp; Commenta</em> o <em>✍️ Collaborativo Completo</em> (copy + riordino).</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.54.0 — Ripristino & Potenziamento Archiviazione Automatica Colonna FATTO</h4>
                <ul style={noteUlStyle}>
                  <li>🗄️ <strong>Archiviazione Automatica Riattivata:</strong> Ripristinato e blindato il sistema di pulizia automatica per le schede spostate nella colonna &quot;FATTO&quot; o &quot;Completato&quot;. Ora gira regolarmente sia tramite Cron notturno sia al caricamento periodico della piattaforma.</li>
                  <li>⚙️ <strong>Soglia Giorni Configurabile nelle Impostazioni:</strong> Nel pannello Impostazioni &gt; <em>Archiviazione Automatica FATTO</em> è ora possibile impostare liberamente dopo quanti giorni archiviare i task completati (es. 7 giorni o a piacimento).</li>
                  <li>🧹 <strong>Pulsante &quot;Archivia Adesso&quot; Manuale:</strong> Aggiunto un pulsante con un click per eseguire immediatamente l&apos;archiviazione di tutti i vecchi task accumulati nella colonna FATTO con notifica di conferma del numero di schede archiviate.</li>
                  <li>🛡️ <strong>Triplo Meccanismo di Esecuzione (Zero Schede Bloccate):</strong> L&apos;archiviazione gira: 1) Con il Cron automatico Vercel alle 02:00; 2) Durante il Daily Recap mattutino; 3) All&apos;accesso in Dashboard (throttled). Nessuna scheda rimarrà più bloccata in bacheca.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.53.0 — Assistente Nautico Barche AI su WhatsApp (Test Parallelo)</h4>
                <ul style={noteUlStyle}>
                  <li>🚤 <strong>Nuovo Tab Riservato &quot;Barche AI&quot; per Alessandro:</strong> Ambiente di test e demo completamente isolato dal flusso Kanban/CRM quotidiano. Visibile esclusivamente all&apos;utente Alessandro per mostrare al cliente il potenziale dell&apos;AI nautica via WhatsApp!</li>
                  <li>📱 <strong>Instradamento Parallelo su 3 Numeri Autorizzati:</strong> Configura fino a 3 numeri telefonici di test. Quando uno di questi numeri scrive (o invia note vocali) su WhatsApp, dialoga direttamente con l&apos;esperto nautico AI senza creare task di agenzia o interferire con le bacheche.</li>
                  <li>📁 <strong>Integrazione Google Drive &amp; Caricamento Diretto PDF:</strong> Collega la tua cartella Google Drive con le schede barca per la sincronizzazione automatica, oppure trascina direttamente i PDF (brochure tecniche) con il caricatore drag &amp; drop rapido!</li>
                  <li>🧠 <strong>Estrazione Intelligente Specifiche con AI:</strong> Quando carichi un PDF, l&apos;AI legge il documento e ne estrae in automatico cantiere, modello, anno, lunghezza, cabine, bagni, motorizzazioni, prezzo e punti di forza salienti.</li>
                  <li>📎 <strong>Invio Automatico Scheda PDF in Allegato via WhatsApp:</strong> Se il cliente su WhatsApp chiede informazioni o richiede la scheda tecnica (&quot;Mi mandi la scheda dell&apos;Oceanis 51?&quot;), l&apos;AI risponde con le specifiche e consegna il file PDF direttamente come allegato documentale nella chat di WhatsApp!</li>
                  <li>💬 <strong>Simulatore WhatsApp Live in Piattaforma:</strong> Prova subito le risposte, la ricerca delle barche per cabine o prezzo e l&apos;invio allegati direttamente dal gestionale grazie alla console di test integrata prima di scrivere da smartphone.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.52.0</h4>
                <ul style={noteUlStyle}>
                  <li>✏️ <strong>Rinomina Rapida Inline dei Clienti:</strong> Ora puoi rinominare qualsiasi cliente direttamente dalla Tabella Matrice cliccando sull&apos;icona matita ✏️, oltre che dal modulo di dettaglio della Rubrica. Il salvataggio è immediato su tutto il gestionale!</li>
                  <li>👁️ <strong>Gestione Clienti Nascosti, Vecchi & Una Tantum:</strong> Fai ordine nella lista con il nuovo pulsante rapido <code>👁️</code>: puoi nascondere al volo clienti vecchi o una tantum dalla vista quotidiana. Attiva il toggle <em>👁️ Mostra Nascosti &amp; Vecchi</em> in alto per ripristinarli o modificarne lo stato (Attivo, Una Tantum, Prospect, Obsoleto, Nascosto) in qualsiasi momento.</li>
                  <li>🛠️ <strong>Integrazione Compiti &amp; Servizi per Collaboratore:</strong> Cliccando sulle celle della Tabella Matrice si apre il configuratore compiti: puoi assegnare o rimuovere con un click mansioni specifiche (<em>Social, Newsletter, ADV, Shooting, Sito Web, Grafica, Blog Post</em> o compiti personalizzati) per ogni collaboratore-cliente!</li>
                  <li>📋 <strong>Hub Compiti &amp; Servizi nella Scheda Cliente:</strong> Nel dettaglio cliente della Rubrica trovi il nuovo hub interattivo per vedere e gestire tutti i servizi attivi con i collaboratori dedicati a ciascun compito.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.51.0</h4>
                <ul style={noteUlStyle}>
                  <li>📊 <strong>Nuova Tabella Matrice Clienti & Utenti:</strong> Arriva la vista tabellare panoramica per monitorare l&apos;intero ecosistema dei clienti e dei collaboratori assegnati! Accessibile con il nuovo selettore <em>📊 Tabella Matrice</em> nella sezione Clienti.</li>
                  <li>▦ <strong>Griglia Matrice 2D con Assegnazione Istantanea:</strong> Righe per i Clienti e colonne per i Collaboratori: clicca direttamente sulle celle della matrice per assegnare o rimuovere un collega da un cliente in un millisecondo, con salvataggio immediato nel database!</li>
                  <li>📈 <strong>Monitoraggio Carico di Lavoro Team:</strong> Barra superiore con contatori in tempo reale di quanti clienti segue ciascun membro del team. Con un semplice tocco su un collaboratore, la tabella isola all&apos;istante solo i suoi clienti.</li>
                  <li>📋 <strong>Doppia Vista (Griglia Matrice & Elenco Compatto):</strong> Scegli se visualizzare la griglia a matrice o l&apos;elenco tabellare con chip del team, conteggio delle schede Kanban attive, stato e accesso diretto a Brain IA e dettagli.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.50.0</h4>
                <ul style={noteUlStyle}>
                  <li>👥 <strong>Assegnazione Collaboratori Diretta ai Clienti:</strong> Nella sezione <em>Clienti</em>, aprendo la scheda di qualsiasi cliente trovi ora il nuovo pannello interattivo "Collaboratori Assegnati". Con un semplice click sui chip dei membri del team puoi associare o disassociare ciascun collaboratore in tempo reale!</li>
                  <li>🎯 <strong>Gestione Libera & Flessibile:</strong> Non serve più dipendere esclusivamente dalla sincronizzazione automatica dei fogli Google: puoi configurare e affinare manualmente il team di lavoro per qualsiasi cliente in pochi secondi.</li>
                  <li>⚡ <strong>Filtro Veloce & Tasti Rapidi:</strong> Include pulsanti istantanei <em>Tutti</em> e <em>Nessuno</em>, badge numerico del team assegnato e campo di ricerca rapido per filtrare i colleghi per nome.</li>
                  <li>🏷️ <strong>Visualizzazione Rubrica a Colpo d&apos;Occhio:</strong> Nella lista clienti a sinistra viene mostrato un badge con il conteggio e i nomi dei colleghi assegnati, rendendo subito chiaro chi segue ciascun account.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.49.0</h4>
                <ul style={noteUlStyle}>
                  <li>🎛️ <strong>Barra Filtri Espandibile ad Alta Affidabilità:</strong> Risolto il problema di apertura del menu filtri! Cliccando sul pulsante <em>Filtri</em> si apre ora istantaneamente una barra strumenti dedicata subito sotto l&apos;header, con i 4 selettori (Cliente, Progetto, Etichetta, Collaboratore) disposti in modo chiaro, comodo e senza alcun ritaglio grafico.</li>
                  <li>⚡ <strong>Zero Sovrapposizioni o Conflitti:</strong> La barra filtri compare in modo pulito ed è facilmente richiudibile con il tasto <em>Chiudi ✕</em> o ri-cliccando su <em>Filtri</em>. Tutti i filtri continuano ad aggiornare la bacheca in tempo reale!</li>
                  <li>🏷️ <strong>Reset Rapido & Badge Intelligente:</strong> Mostra il conteggio esatto dei filtri attivi sia sul pulsante che nella barra, con tasto rapido per azzerarli tutti con un solo click.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.48.0</h4>
                <ul style={noteUlStyle}>
                  <li>🎛️ <strong>Header Ultra-Compatto & Pulito:</strong> Addio allo scroll orizzontale della barra di navigazione! I 4 menu a tendina ingombranti (Clienti, Progetti, Etichette, Utenti) sono stati racchiusi in un comodo pulsante a comparsa <em>Filtri</em> con pannello dedicato in stile Linear/Notion.</li>
                  <li>🏷️ <strong>Badge Filtri Attivi & Reset Rapido:</strong> Quando uno o più filtri sono attivi, il pulsante <em>Filtri</em> mostra un badge con il conteggio e compare un tasto rapido <em>Azzera</em> (✕) per ripristinare la vista completa con un solo click.</li>
                  <li>🖥️ <strong>Tutte le Schede Sempre Visibili:</strong> Ora tutte le bacheche e sezioni (Kanban, Social, Progetti, Clienti, Accessi, Commerciale, Management, Classifica, Impostazioni) sono perfettamente visibili e accessibili a colpo d&apos;occhio senza mai dover scorrere orizzontalmente.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.47.0</h4>
                <ul style={noteUlStyle}>
                  <li>🎯 <strong>Notifiche Email Intelligenti & Mirate:</strong> Eliminate definitivamente le email su attività altrui non di tua competenza! Ora ricevi aggiornamenti via mail <em>esclusivamente</em> per le schede e i task a cui sei direttamente assegnato o in cui sei stato esplicitamente menzionato con <code>@nome</code>.</li>
                  <li>💬 <strong>Commenti Riservati agli Assegnatari:</strong> I commenti su una scheda inviano una notifica soltanto ai collaboratori assegnati a quella specifica scheda, senza più inviare avvisi a pioggia a tutti i membri della bacheca.</li>
                  <li>📲 <strong>Avvisi WhatsApp Istantanei per Nuove Assegnazioni:</strong> Quando un collega ti assegna una nuova scheda o un nuovo task della checklist, ricevi immediatamente una notifica su WhatsApp con il titolo dell&apos;attività, chi te l&apos;ha assegnata e il link per aprirla al volo!</li>
                  <li>🛡️ <strong>Zero Auto-Notifiche & Consegna Multi-Livello:</strong> Se ti auto-assegni una scheda o un task, il sistema non ti invia alcuna notifica per evitare auto-spam. La consegna WhatsApp sfrutta inoltre un sistema intelligente a 3 livelli con fallback per garantire la ricezione al 100% in ogni momento.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.46.0</h4>
                <ul style={noteUlStyle}>
                  <li>📱 <strong>Esperienza Mobile Rivoluzionata:</strong> Addio alla colonna clienti laterale che occupava il 40% dello schermo! Su smartphone ogni cliente ha ora la sua barra di intestazione full-width dedicata, e le colonne Kanban scorrono a tutto schermo senza sovrapposizioni.</li>
                  <li>🏷️ <strong>Filtro Rapido Clienti a Chips:</strong> Aggiunta una barra orizzontale a scorrimento in cima alla bacheca mobile: con un semplice tocco puoi isolare istantaneamente le schede di un singolo cliente ("Meggetto", "Biondi Yacht", ecc.) o tornare a vederli tutti!</li>
                  <li>🎛️ <strong>Header & Navigazione Mobile Completa:</strong> Ripristinate tutte le funzioni su mobile: selettore rapido delle bacheche e campanella notifiche direttamente nell&apos;header, barra rapida con bottoni per <em>La Mia Giornata</em>, <em>I Miei Task</em> e <em>Importa AI</em>, e un menu a cassetto (drawer) completo di tutte le sezioni, profilo utente e logout.</li>
                  <li>📲 <strong>Installabile come App (PWA):</strong> GestionAle è ora una Progressive Web App! Aggiungendola alla schermata Home del tuo iPhone o Android si aprirà a tutto schermo come una vera app nativa, con icona dedicata e senza barre del browser.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.45.0</h4>
                <ul style={noteUlStyle}>
                  <li>⚡ <strong>Webhook WhatsApp Asincrono Ultra-Rapido:</strong> Riscritto il webhook di ricezione per rispondere istantaneamente a Meta (&lt;50ms) e delegare l'elaborazione dell'Intelligenza Artificiale in background con un timeout esteso a 60 secondi. Questo elimina qualsiasi caduta di connessione o mancata risposta dovuta ai tempi di attesa di Whisper e GPT!</li>
                  <li>🛡️ <strong>Notifica Errori & Resilienza Roger:</strong> Se si verifica un intoppo temporaneo durante l'elaborazione di un vocale o di una domanda, Roger non rimane più in silenzio ma invia un messaggio di avviso direttamente su WhatsApp per avvertire l'utente.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.44.0</h4>
                <ul style={noteUlStyle}>
                  <li>👑 <strong>Pulsante Invio Manuale & Stato Daily Recap:</strong> Nella dashboard Management è stato aggiunto un nuovo box di controllo per il Daily Recap. Ora puoi vedere data e ora esatta dell'ultimo invio (con conteggio messaggi WhatsApp ed email consegnati) e puoi forzare l'invio immediato in qualsiasi momento con un semplice click!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.43.1</h4>
                <ul style={noteUlStyle}>
                  <li>⚡ <strong>Ottimizzazione Daily Recap & WhatsApp:</strong> Potenziato il recap automatico del mattino con estensione del timeout di esecuzione a 60 secondi e invio indipendente di WhatsApp ed Email, garantendo la ricezione puntuale del riepilogo anche con alto carico di task.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.43.0</h4>
                <ul style={noteUlStyle}>
                  <li>🎙️ <strong>Note Vocali WhatsApp:</strong> Ora puoi mandare messaggi vocali su WhatsApp! L'IA li trascrive istantaneamente con Whisper e crea task, assegna persone e fissa scadenze al volo.</li>
                  <li>🔍 <strong>Chiedi a GestionAle su WhatsApp:</strong> Puoi fare domande su WhatsApp (es. "Cosa c'è in scadenza oggi?", "Quali task ha Carlo?") e l'IA ti risponderà con l'elenco aggiornato in tempo reale.</li>
                  <li>✅ <strong>Smarca Task via WhatsApp:</strong> Scrivi "Ho completato il task X" o "Smarca la scheda Y" e la scheda verrà spostata automaticamente nella colonna FATTO.</li>
                  <li>📱 <strong>WhatsApp per i Collaboratori & Briefing:</strong> Nel pannello Management puoi inserire il numero WhatsApp dei collaboratori per fargli ricevere il recap mattutino dei task direttamente sul telefono!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.42.0</h4>
                <ul style={noteUlStyle}>
                  <li>💬 <strong>Integrazione WhatsApp AI:</strong> Ora puoi inviare un semplice messaggio WhatsApp al tuo numero aziendale per creare task, checklist e note per qualsiasi cliente! L'IA riconosce automaticamente il cliente, l'eventuale collaboratore a cui assegnare l'attività, le scadenze e le sotto-attività, rispondendoti direttamente su WhatsApp con il riepilogo di ciò che ha creato.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.41.0</h4>
                <ul style={noteUlStyle}>
                  <li>🤝 <strong>Nuovo Modulo CRM Commerciale:</strong> Aggiunto un tab dedicato esclusivamente all'acquisizione nuovi clienti! Funziona come una Kanban board ma è slegata dall'operatività: permette di tracciare i Lead per ShinyUp e Daphlab dalla fase di primo contatto fino al preventivo.</li>
                  <li>🎉 <strong>Conversione Magica:</strong> Quando sposti un Lead nella colonna "Vinto", appare un pulsante magico per trasformare subito quel contatto in un vero e proprio "Cliente" operativo con un click (con tanto di coriandoli virtuali!).</li>
                  <li>🔒 <strong>Accessi Controllati:</strong> Il modulo commerciale è privato. Solo tu (Amministratore) puoi decidere chi può vederlo, attivando la spunta "Abilita Tab Commerciale" dalla sezione Management.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.40.0</h4>
                <ul style={noteUlStyle}>
                  <li>👑 <strong>Management Tracking:</strong> Nella sezione Management, all'interno della scheda di ciascun collaboratore, ora puoi vedere l'<strong>Ultimo Accesso</strong> (quando ha aperto l'app l'ultima volta) e l'<strong>Ultima Mail Inviata</strong> (l'ultima volta che il sistema gli ha mandato un avviso per un'assegnazione o menzione). Ottimo per capire chi sta ignorando i task!</li>
                  <li>🏆 <strong>Classifica Divisa (Schede vs Task):</strong> La classifica del team è stata aggiornata! Ora ha due comodi bottoni per vedere sia chi chiude più schede (Bacheca messa su fatto), sia chi completa più singoli sotto-task.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.39.0</h4>
                <ul style={noteUlStyle}>
                  <li>🤖 <strong>Integrazione Gemini Vocale (Nuova Funzione):</strong> Ora puoi parlare con il tuo telefono e dire a Gemini di creare un task su GestionAle! Vai nelle Impostazioni &gt; "Integrazione Gemini" per generare la tua API Key segreta, e configura il tuo Gem personalizzato usando le specifiche fornite dall'Assistente (su `tuo-dominio.com/openapi.yaml`). GestionAle capirà in automatico chi è il cliente, chi assegnare e dove piazzare la scheda!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.38.3</h4>
                <ul style={noteUlStyle}>
                  <li>🩹 <strong>Bugfix Descrizione Schede:</strong> Risolto un bug fastidioso che faceva "uscire" automaticamente dalla casella della descrizione quando si provava a scrivere per la prima volta in una scheda vuota. Ora il focus rimane saldo al suo posto!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.38.2</h4>
                <ul style={noteUlStyle}>
                  <li>🏷️ <strong>Gestione Stato Clienti:</strong> Aggiunto un comodo menu a tendina nella scheda di modifica dei clienti (nella vista "Clienti") per impostare lo stato di un cliente come Attivo, Prospect o Obsoleto!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.38.1</h4>
                <ul style={noteUlStyle}>
                  <li>🏢 <strong>Cliente in "La Mia Giornata":</strong> Aggiunto il nome del cliente di riferimento sopra ogni task nella vista "La Mia Giornata". Nessun dubbio su chi sia il committente!</li>
                  <li>🧹 <strong>Pulizia menu a tendina:</strong> Ora i clienti obsoleti non vengono più mostrati nei filtri generali della dashboard e nella selezione cliente per le nuove schede (mantenendo comunque visibili quelli a cui stai già lavorando).</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.38.0</h4>
                <ul style={noteUlStyle}>
                  <li>🏆 <strong>Classifica più equa:</strong> Da oggi i punti per le "Schede Chiuse" e i "Task Completati" vengono assegnati **soltanto a chi esegue fisicamente l'azione** (chi clicca la spunta o trascina la scheda su Fatto), e non più a tutti i membri assegnati alla scheda. Per le schede completate in passato, i punti rimangono assegnati a tutti i membri per non azzerare lo storico.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.37.1</h4>
                <ul style={noteUlStyle}>
                  <li>🩹 <strong>Hotfix Assegnazioni e Modifiche:</strong> Risolto un bug critico che impediva di assegnare utenti, etichette o clienti alle schede. Questo era un "danno collaterale" dell'ultimo aggiornamento, ora tornato tutto perfettamente funzionante!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.37.0</h4>
                <ul style={noteUlStyle}>
                  <li>🔔 <strong>Notifiche di Completamento:</strong> Ora, quando una scheda viene spostata in "Fatto" (o in una lista di completamento), oppure quando viene spuntato un task/sottotask, tutti i membri assegnati a quella scheda riceveranno una notifica istantanea su GestionAle.</li>
                  <li>✍️ <strong>Fix Descrizioni Scheda:</strong> Risolto definitivamente il problema che causava la chiusura involontaria della scheda o la perdita di testo mentre si scriveva nella descrizione (incluso l'uso delle menzioni con @).</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.36.6</h4>
                <ul style={noteUlStyle}>
                  <li>🏅 <strong>Classifica Team:</strong> Risolto un bug che mostrava "0 Task" per tutti gli utenti nella classifica. Ora il sistema conta correttamente i task completati basandosi sull'assegnazione della scheda madre!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.36.5</h4>
                <ul style={noteUlStyle}>
                  <li>🩹 <strong>Hotfix Mensioni:</strong> Risolto un bug che causava la chiusura della scheda invece di inserire il nome quando si selezionava un utente dalla tendina delle menzioni.</li>
                  <li>✉️ <strong>Hotfix Email:</strong> Corretto un bug per cui i link nelle email di notifica (Recap giornaliero, assegnazioni) contenevano un doppio "https://" e risultavano corrotti.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.36.4</h4>
                <ul style={noteUlStyle}>
                  <li>🩹 <strong>Hotfix:</strong> La barra di navigazione ora rimane tutta su una riga e la barra di scorrimento laterale brutta è stata nascosta (è comunque possibile scorrere muovendo il dito/mouse).</li>
                  <li>🎖️ <strong>Titoli Leaderboard:</strong> Ora vengono assegnati titoli solo a chi ha effettivamente completato task o schede. Chi è a zero ha un simpatico "In panchina"!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.36.3</h4>
                <ul style={noteUlStyle}>
                  <li>🔧 <strong>Fix Header e Metriche:</strong> Sistemato l'impaginamento della barra di ricerca che fuoriusciva sui monitor più piccoli.</li>
                  <li>🖼️ <strong>Foto di Roger:</strong> Ora la foto della nostra mascotte preferita è finalmente visibile!</li>
                  <li>⏱️ <strong>Metriche in Giorni:</strong> Le metriche di "Tempo di Completamento" (ex Velocità) ora sono espresse in "Giorni" anziché "Ore" per maggiore chiarezza.</li>
                  <li>🎖️ <strong>Classifica Simpatica:</strong> Aggiunti titoli onorifici divertenti nella Leaderboard per chi domina la classifica!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.36.1</h4>
                <ul style={noteUlStyle}>
                  <li>🩹 <strong>Hotfix:</strong> Corretto un problema di navigazione del pulsante di RogerMascot che rimandava a una pagina vuota.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.36.0</h4>
                <ul style={noteUlStyle}>
                  <li>🐶 <strong>Roger Mascot Rivisitato:</strong> Roger ora è più discreto, interviene solo per i task in scadenza e ha una comoda funzione di "Snooze" (Rinvio).</li>
                  <li>🏆 <strong>Classifica Team (Leaderboard):</strong> Aggiunta una classifica pubblica in alto per vedere chi sta chiudendo più schede e task.</li>
                  <li>⏱️ <strong>Metriche Admin:</strong> Nel pannello Management, ora è visibile il tempo medio (in ore) impiegato da ciascun utente per chiudere una scheda.</li>
                  <li>💬 <strong>Chat Compatta:</strong> La chat di scheda ora è meno ingombrante e più facile da leggere.</li>
                  <li>🧹 <strong>Pulizia:</strong> Rimossi i messaggi di "Tutto pulito" dalle bacheche vuote per un aspetto più rigoroso.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.35.0</h4>
                <ul style={noteUlStyle}>
                  <li>💬 <strong>Chat di Scheda & Menzioni in Tempo Reale:</strong> I commenti ora si comportano come una vera chat dal vivo! Quando menzioni un collega (@nome), riceverà un popup sonoro immediato sulla sua schermata senza dover ricaricare la pagina.</li>
                  <li>🐶 <strong>La Mascotte Roger:</strong> Fai ciao a Roger! Comparirà in basso a destra per avvisarti amichevolmente se hai schede in ritardo o se stai lavorando da troppo tempo senza sosta (ricordandoti di fare una pausa caffè ☕).</li>
                  <li>🏆 <strong>Titoli Gamification nel Management:</strong> Ora nel pannello amministrativo compaiono simpatici titoli di merito ("Distruttore di Task", "Macchina da Guerra") in base alle performance e schede completate di ogni collaboratore.</li>
                  <li>✨ <strong>Email e Saluti Personalizzati:</strong> Aggiunti saluti motivazionali all'ingresso nel gestionale e email giornaliere molto più simpatiche (scritte direttamente da Roger in stile assistente canino!).</li>
                  <li>☕ <strong>Stati Vuoti Rilassanti:</strong> Le liste senza schede mostreranno ora l'avviso "Tutto pulito!" per dare un senso di traguardo raggiunto e relax visivo.</li>
                </ul>
              </div>
              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.34.1</h4>
                <ul style={noteUlStyle}>
                  <li>📈 <strong>Miglioramento KPI Produttività:</strong> Sistemato il conteggio dei task "Completati". Ora il sistema include nel calcolo anche i task storici che sono stati successivamente archiviati per pulizia della bacheca, fornendo un report di performance reale e non al ribasso.</li>
                  <li>⏱️ <strong>Nuovo KPI "In Ritardo":</strong> Aggiunto un nuovo indicatore rosso che segnala immediatamente quante schede attualmente in carico all'utente hanno superato la data di scadenza.</li>
                  <li>🐛 <strong>Fix Resoconto Tempo Giornaliero:</strong> Risolto un bug visivo nel pannello Management che mostrava come "Loggato Oggi" l'ultimo tempo registrato settimane fa per gli utenti inattivi. Ora, se l'utente non entra nel giorno corrente, il contatore giornaliero mostrerà correttamente zero.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.34.0</h4>
                <ul style={noteUlStyle}>
                  <li>📱 <strong>Modalità Mobile Responsiva:</strong> L'app è ora completamente ottimizzata per schermi piccoli! Header compatto con menu ad Hamburger, bacheca Kanban con scorrimento laterale "Swipe" colonna per colonna, e modali delle schede a schermo intero. Finalmente GestionAle comodissimo anche in mobilità!</li>
                  <li>🏆 <strong>Nuovi KPI nel Management:</strong> Aggiunta una nuova sezione "Produttività (Completati)" nel pannello Admin, per visualizzare non solo il carico operativo attivo, ma anche i task, i progetti e le schede completati da ciascun utente.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.33.1</h4>
                <ul style={noteUlStyle}>
                  <li>🐛 <strong>Hotfix Memoria Bacheca:</strong> Corretto un conflitto che resettava l'ultima bacheca visitata ogni volta che si ricaricava la pagina. Ora la memoria locale funziona correttamente!</li>
                  <li>🧠 <strong>Memoria Bacheca Preferita:</strong> Ora il gestionale si ricorda qual è l'ultima bacheca che stavi visualizzando, e te la riaprirà in automatico al prossimo accesso! Niente più aperture forzate sulla bacheca "Plan 2027" se stai lavorando su "Produzione".</li>
                  <li>🐛 <strong>Fix Menzioni (Falsi Positivi):</strong> Abbiamo sistemato il sistema di menzioni (@). Prima, menzionando "@ale", il sistema notificava erroneamente tutti gli utenti che si chiamavano Alessandro, Alessio, o che avevano un nome che iniziava per Ale. Ora le menzioni sono precise e notificano solo la persona esatta!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.32.0</h4>
                <ul style={noteUlStyle}>
                  <li>📊 <strong>Avanzamento Task nelle Anteprime:</strong> Ora puoi vedere a colpo d'occhio l'avanzamento dei lavori direttamente nelle schede della bacheca (e nella sezione "La Mia Giornata")! Se una scheda contiene una o più checklist, apparirà una barra di progresso e il conteggio dei task completati, per un colpo d'occhio immediato.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.31.1</h4>
                <ul style={noteUlStyle}>
                  <li>✅ <strong>Fix Clonazione Schede:</strong> Risolto un fastidioso bug per cui, copiando una scheda, i sottotask delle checklist perdevano la loro gerarchia (diventando tutti task principali). Ora la clonazione preserva perfettamente tutto l'albero di dipendenze!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.31.0</h4>
                <ul style={noteUlStyle}>
                  <li>🏢 <strong>Bacheche Interne (Agenzia):</strong> Ora puoi configurare una bacheca come "Interna" dalle Impostazioni! Selezionando questa modalità, la bacheca nasconderà completamente la logica dei Clienti e dei Progetti, fondendo tutte le schede in un'unica vista pulita. Perfetto per la gestione interna di ShinyUp!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.30.2</h4>
                <ul style={noteUlStyle}>
                  <li>👥 <strong>Fix Assegnazione Utenti alle Bacheche:</strong> Risolto un fastidioso bug (effetto race-condition) che rendeva impossibile assegnare velocemente più utenti a una nuova bacheca. Ora i click multipli vengono registrati istantaneamente e in parallelo!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.30.1</h4>
                <ul style={noteUlStyle}>
                  <li>⏱️ <strong>Fix Tracciamento Tempi:</strong> Risolto un bug che faceva lievitare il tempo "Loggato" all'infinito se si lasciava la scheda aperta nel weekend. Ora il sistema rileva l'inattività: se non tocchi il mouse o la tastiera per più di 5 minuti, il conteggio del tempo viene temporaneamente messo in pausa in modo intelligente!</li>
                  <li>🐛 <strong>Fix Reset Mezzanotte:</strong> Corretto un problema tecnico che causava la sovrapposizione errata dei tempi "Attivo" del giorno precedente a causa del fuso orario del server.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.30.0</h4>
                <ul style={noteUlStyle}>
                  <li>☁️ <strong>Upload Nativo Allegati:</strong> Ora puoi caricare file, immagini e documenti direttamente dal tuo computer all'interno delle schede. I file vengono salvati su Vercel Blob.</li>
                  <li>🧹 <strong>Pulizia Automatica Storage:</strong> Aggiunta l'eliminazione a cascata: quando elimini un allegato, una scheda o un'intera bacheca, tutti i file fisici collegati verranno automaticamente distrutti da Vercel Blob per liberare spazio!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.29.2</h4>
                <ul style={noteUlStyle}>
                  <li>🙋‍♂️ <strong>Filtro Diretto "I Miei Task":</strong> Aggiunto un comodissimo pulsante rapido vicino a "La Mia Giornata" che ti permette, con un solo click, di filtrare l'intera visuale Kanban mostrando esclusivamente le schede in cui sei coinvolto tu!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.29.1</h4>
                <ul style={noteUlStyle}>
                  <li>📐 <strong>Allineamento Perfetto:</strong> Rese le colonne della bacheca Kanban a larghezza fissa per garantire un allineamento millimetrico perfetto tra intestazioni e celle in ogni situazione.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.29.0</h4>
                <ul style={noteUlStyle}>
                  <li>🦄 <strong>Temi Divertenti & Animati:</strong> Aggiunti tre nuovi temi per personalizzare la tua esperienza (Unicorno Magico, Palloncini in Festa, Tramonto Rilassante). Provali nelle Impostazioni!</li>
                  <li>👤 <strong>Assegnatari Visibili in Kanban:</strong> Ora puoi vedere immediatamente chi sta lavorando a una scheda grazie all'icona assegnatario che appare direttamente nell'anteprima della scheda in bacheca.</li>
                </ul>
              </div>
              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.28.0</h4>
                <ul style={noteUlStyle}>
                  <li>🧹 <strong>Pulizia Menu:</strong> Rimossa la modalità "Zen" (poco utilizzata) e spostato il pulsante Archivio nel pannello Impostazioni per avere una navigazione molto più chiara e pulita.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.27.0</h4>
                <ul style={noteUlStyle}>
                  <li>📣 <strong>Bacheca Annunci:</strong> Aggiunto un nuovo sistema di annunci globale per il team. Gli amministratori possono pubblicare comunicazioni dalla sezione Impostazioni. Quando c'è un nuovo annuncio non letto, l'icona del Megafono in alto lampeggerà! Cliccando l'icona si accede allo storico di tutte le vecchie comunicazioni.</li>
                  <li>📘 <strong>Manuale Operativo:</strong> È stato redatto un manuale operativo completo per l'utilizzo del gestionale.</li>
                </ul>
              </div>
              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.26.2</h4>
                <ul style={noteUlStyle}>
                  <li>🗓️ <strong>Fix Date:</strong> Risolto il fastidioso problema che impediva di digitare correttamente l'anno nelle date di scadenza delle schede. Ora l'aggiornamento avviene solo al "click fuori" dal campo, permettendo una digitazione fluida. È stata anche resa visibile l'icona nativa del calendario che spariva con il tema scuro!</li>
                  <li>✉️ <strong>Notifiche Potenziate:</strong> Le email di notifica ora riportano chiaramente il nome di chi ha aggiunto la scheda, e (ovviamente) evitano di inviare la notifica a chi ha appena compiuto l'azione. Addio doppioni automatici!</li>
                </ul>
              </div>
              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.26.1</h4>
                <ul style={noteUlStyle}>
                  <li>💅 <strong>Restyling Calendario Social:</strong> Aggiunta una legenda discreta in alto. I colori degli stati ora sono molto più chiari e intuitivi (verde acceso per i Programmati, verde tenue per le Bozze, arancione per Da Fare). Le etichette dei social network (es. IG/FB, TikTok) non sono più rosse per evitare l'effetto "alert".</li>
                  <li>🔍 <strong>Dettagli completi nel Post:</strong> L'importazione dal PED ora aggrega e mostra direttamente all'interno della scheda del post tutte le sezioni disponibili: Topic, Eventi, Foto e Contenuto. Cliccando sulla scheda, hai finalmente il controllo visivo totale su ciò che devi pubblicare.</li>
                </ul>
              </div>
              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.26.0</h4>
                <ul style={noteUlStyle}>
                  <li>⏱️ <strong>Tempo Loggato vs Tempo Attivo:</strong> Il sistema ora distingue il tempo in cui si ha la pagina aperta dal tempo in cui si interagisce attivamente con il gestionale (movimento mouse, scroll, tastiera). Nel pannello di Gestione è possibile visualizzare entrambe le metriche affiancate.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.25.0</h4>
                <ul style={noteUlStyle}>
                  <li>🔍 <strong>Ricerca Accessi e Pulizia Nomi:</strong> La dicitura "Appunti:" è stata rimossa per rendere i nomi degli accessi più puliti. Inoltre, per facilitare la navigazione, è stata aggiunta una <strong>nuova barra di ricerca</strong> nella schermata Accessi che permette di cercare istantaneamente per nome dell'accesso, note contenute o nome del cliente associato.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.24.0</h4>
                <ul style={noteUlStyle}>
                  <li>✨ <strong>UI Scheda Cliente Migliorata:</strong> Ulteriore ottimizzazione del layout del cliente. Il pulsante di "Salva Modifiche" è stato spostato in alto a destra per maggiore comodità, la visualizzazione dei dati sincronizzati da Fogli Google è stata compattata ed evidenziata per occupare meno spazio mantenendo chiarezza, e la sezione Appunti Veloci è stata definitivamente migrata: tutti i vecchi appunti sono stati salvati come "Accessi" e uniti alla gestione rubrica. E ovviamente, l'intera "Zona Pericolosa" è stata portata in fondo alla scheda!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.23.0</h4>
                <ul style={noteUlStyle}>
                  <li>📊 <strong>Tracciamento Attività Utenti:</strong> Nel pannello "Management" le statistiche dei collaboratori sono state potenziate. Ora è possibile vedere, oltre agli accessi totali e al tempo complessivo speso, anche il <strong>tempo di utilizzo specifico di "Oggi"</strong> per capire meglio l'utilizzo quotidiano della piattaforma.</li>
                  <li>💅 <strong>UI Impostazioni Cliente:</strong> Ridisegnato il layout della scheda impostazioni Cliente. I link di intelligenza artificiale (Claude e NotebookLM) e la "Zona Pericolosa" sono stati raggruppati in sezioni espandibili per evitare clic accidentali e mantenere un'interfaccia più pulita. Il Piano Editoriale Social è stato spostato più in alto per un accesso più rapido.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.22.0</h4>
                <ul style={noteUlStyle}>
                  <li>🗑️ <strong>Rimozione Timeline:</strong> La scheda Timeline è stata dismessa per semplificare l'interfaccia e concentrare l'attenzione sul nuovo Calendario Social e sulla vista Kanban.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.21.0</h4>
                <ul style={noteUlStyle}>
                  <li>✨ <strong>Modale Social Post:</strong> I post social non sono più semplici riquadri! Cliccando su un post nel calendario (senza trascinarlo) si aprirà un nuovo Modale dove potrai impostarne lo stato, scrivere note/copy ed entrare in discussione con il team tramite commenti, proprio come per le schede Kanban.</li>
                  <li>🎨 <strong>Stati e Colori Intelligenti:</strong> Assegnando uno stato al post (es. In Approvazione, Programmato, Saltato) la schedina nel calendario assumerà colorazioni o animazioni specifiche per darti un feedback visivo immediato a colpo d'occhio.</li>
                  <li>🗑️ <strong>Eliminazione di Massa Intelligente:</strong> Di fianco al pulsante "Genera mese" è stato inserito un cestino rosso. Questo pulsante è in grado di leggere i filtri attivi in quel momento: svuoterà solo i post della settimana corrente, dell'intero mese o del singolo cliente selezionato, chiedendo sempre conferma prima!</li>
                  <li>⬆️ <strong>Menu di Navigazione:</strong> Il pulsante Social è stato promosso in seconda posizione, subito dopo Kanban, per facilitarne l'accesso.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.20.0</h4>
                <ul style={noteUlStyle}>
                  <li>✨ <strong>Filtri Calendario Social:</strong> Aggiunti filtri per Cliente e per Utente nel Calendario Social per una visualizzazione mirata dei post!</li>
                  <li>✨ <strong>Sincronizzazione Social su "La mia giornata":</strong> Ora i post social assegnati a te compaiono direttamente nella vista "La mia giornata" se sono previsti per la data odierna.</li>
                  <li>✨ <strong>Drag & Drop Social Calendario:</strong> Trasforma i piani editoriali in post effettivi generandoli mese per mese, dopodiché potrai trascinarli liberamente nel calendario per riprogrammarli!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.19.0</h4>
                <ul style={noteUlStyle}>
                  <li>✨ <strong>Calendario Social Unificato:</strong> È nata una nuova area! Nel menu principale troverai la nuova scheda "Social". Si tratta di un calendario (Mensile/Settimanale) dove atterrano in automatico le scadenze ricorrenti di tutti i clienti.</li>
                  <li>✨ <strong>Piano Editoriale per Cliente:</strong> Ora nella scheda <em>Clienti</em> puoi impostare quante volte a settimana un cliente pubblica (Post, Reel, Storie, Video) distribuendoli nei giorni dal Lunedì alla Domenica. Il Calendario Social leggerà questi dati e posizionerà da solo i riquadri riepilogativi!</li>
                  <li>🐛 <strong>Fix Recap Giornaliero:</strong> Risolto il problema che impediva l'invio corretto della mail riepilogativa mattutina su Vercel. Ora le scadenze orfane e i task sprovvisti di assegnatario non bloccheranno l'invio.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.18.0</h4>
                <ul style={noteUlStyle}>
                  <li>✨ <strong>Estrazione Automatica Checklist:</strong> Nel dettaglio delle schede, accanto al titolo "Descrizione", è comparso un nuovo pulsante magico. Cliccandolo, l'Intelligenza Artificiale leggerà la descrizione (es. appunti di una call presi al volo) ed estrarrà in automatico una lista pulita di azioni da svolgere, creando una Checklist pronta all'uso!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.17.0</h4>
                <ul style={noteUlStyle}>
                  <li>🧠 <strong>Brain (Knowledge Base AI):</strong> Nuovo sistema "Brain" per ogni cliente. Una memoria virtuale alimentata dall'IA che archivia in modo permanente appunti, testi e meeting. Cliccando sull'icona potrai chattare con l'assistente che risponderà alle tue domande basandosi esclusivamente sulla conoscenza caricata (no allucinazioni).</li>
                  <li>📬 <strong>Integrazione Email-to-Brain:</strong> Qualsiasi testo, appunti o riassunto di call (anche da bot come Gemini) inviato via email a GestionAle verrà analizzato dalla nostra IA generale che, riconoscendo il riassunto, lo inietterà automaticamente e silenziosamente nel Brain del cliente giusto!</li>
                  <li>🗂️ <strong>Accesso Rapido UI:</strong> Aggiunta l'icona "🧠 Brain" in posizioni strategiche per arrivarci in un clic senza perdere tempo: a fianco del nome cliente nella vista Kanban, in alto a destra nel dettaglio delle singole task, e ovviamente nell'anagrafica Clienti.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.16.0</h4>
                <ul style={noteUlStyle}>
                  <li>👑 <strong>Dashboard Management:</strong> Nuova scheda riservata esclusivamente agli amministratori, dedicata al monitoraggio delle prestazioni, dei login e del carico di lavoro del team (Task, Sottotask, Bacheche, Clienti e Progetti).</li>
                  <li>🌡️ <strong>Termometro Scadenze Kanban:</strong> Ridisegnata la UI delle date di scadenza nelle schede Kanban. Ora includono un "termometro" visivo e un'etichetta di conto alla rovescia (es. "2 gg") che evidenzia in modo molto più chiaro e immediato l'urgenza della task.</li>
                  <li>📧 <strong>Link Corretti nelle Notifiche:</strong> Risolto un bug che inseriva link errati nelle email automatiche. Ora il sistema individua automaticamente il dominio di produzione corretto.</li>
                  <li>☑️ <strong>Assegnazione Clienti Migliorata:</strong> Trasformato il menu di selezione Clienti in una comoda lista di checkbox, permettendo di salvare credenziali e accessi senza dover forzatamente assegnare un cliente.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.15.0</h4>
                <ul style={noteUlStyle}>
                  <li>👥 <strong>Collaboratori sui Progetti:</strong> È ora possibile assegnare i collaboratori direttamente ai Progetti tramite l'apposito modulo. Gli avatar saranno visibili nelle schede progetto.</li>
                  <li>📊 <strong>Analisi Carico Lavoro Avanzata:</strong> Nel pannello Impostazioni, la sezione "Gestione Team" mostra ora mini-istogrammi grafici che evidenziano istantaneamente il peso del lavoro (Schede, Task, Progetti e Clienti) rispetto agli altri membri del team.</li>
                  <li>🔍 <strong>Dettaglio Effort Clienti:</strong> Cliccando sulla riga di un collaboratore nelle Impostazioni, si espande una vista con la lista dei Clienti assegnati (dedotta dai Google Sheet) e il relativo Effort (%).</li>
                  <li>✏️ <strong>Modifica Rapida Utenti:</strong> Gli Admin possono ora modificare al volo "Nome" e "Email" di un membro del team senza doverlo ricreare.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.14.0</h4>
                <ul style={noteUlStyle}>
                  <li>🤖 <strong>Integrazione Claude AI:</strong> Nelle impostazioni dei Clienti (anagrafica) è ora presente un campo per inserire il link diretto al Progetto Claude specifico per quel cliente.</li>
                  <li>🔗 <strong>Accesso Rapido da Kanban:</strong> Se a un cliente è stato assegnato un link Claude, su tutte le sue schede nel tabellone Kanban apparirà un comodo pulsantino "🤖 Claude" accanto alla data di scadenza. Ti basterà un clic per atterrare istantaneamente nella chat corretta di quell'assistente!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.13.0</h4>
                <ul style={noteUlStyle}>
                  <li>⚡ <strong>Sincronizzazione in Tempo Reale:</strong> La bacheca Kanban e le schede ora si aggiornano automaticamente ogni 10 secondi "dietro le quinte". Vedrai il lavoro dei tuoi colleghi materializzarsi sullo schermo senza mai dover ricaricare la pagina!</li>
                  <li>🛡️ <strong>Modifiche Sicure:</strong> Quando stai digitando una descrizione o stai compilando una checklist, l'aggiornamento automatico non ti farà perdere il focus né i dati non salvati.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.12.0</h4>
                <ul style={noteUlStyle}>
                  <li>📅 <strong>Recap Giornaliero Migliorato:</strong> La mail del buongiorno ora include una suddivisione chiara tra le task in scadenza oggi (o già scadute) e quelle in scadenza domani.</li>
                  <li>🏷️ <strong>Dettagli Task nella Mail:</strong> Aggiunte le etichette di priorità, i clienti e le date di scadenza esatte direttamente nella lista delle cose da fare.</li>
                  <li>⏰ <strong>Orario di Invio:</strong> Il recap mattutino ora viene inviato esattamente alle 9:10 (fuso orario di Roma) per allinearsi perfettamente all'inizio della giornata lavorativa.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.11.0</h4>
                <ul style={noteUlStyle}>
                  <li>📬 <strong>Rate Limiting Email:</strong> Basta caselle di posta intasate! Il sistema ora raggruppa le notifiche e invia al massimo un'email riassuntiva ogni 3 ore per ciascun utente. Le notifiche intermedie rimangono in coda finché non scade il tempo.</li>
                  <li>➕ <strong>Creazione Rapida Cliente:</strong> Aggiunto un comodo pulsante "+" direttamente nella cella "Cliente | Stato" della vista Kanban. Cliccandolo, puoi inserire istantaneamente il nome di un nuovo cliente senza dover passare dalle impostazioni!</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.10.0</h4>
                <ul style={noteUlStyle}>
                  <li>🤖 <strong>Task via Email (Inbound):</strong> Inoltra o invia email a `assistente@gestionale.shinyup.it`! Il gestionale riceverà le mail, l'AI estrarrà il testo in automatico e creerà una scheda (con le eventuali liste di To-Do) nel Progetto/Cliente corretto.</li>
                  <li>🏷️ <strong>Etichetta "DA MAIL":</strong> Le schede create in automatico dall'assistente AI tramite l'inoltro email verranno contrassegnate automaticamente da un'etichetta azzurra "DA MAIL" per un rapido riconoscimento.</li>
                  <li>💨 <strong>Eliminazione Schede Istantanea:</strong> Migliorata la reattività della board Kanban. Quando archivi o elimini una scheda, scompare istantaneamente dalla vista senza dover ricaricare la pagina manualmente.</li>
                </ul>
              </div>
              
              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.9.2</h4>
                <ul style={noteUlStyle}>
                  <li>📈 <strong>Grafici Storici Reali:</strong> La Roadmap Temporale dei Progetti ora traccia i completamenti reali giorno per giorno, mostrando il vero avanzamento storico invece di una stima lineare. <em>Nota: le schede e i task vecchi appariranno raggruppati alla data di oggi, ma i prossimi avanzamenti saranno tracciati precisamente nel giorno in cui vengono eseguiti!</em></li>
                  <li>📅 <strong>Giorni Lavorativi per Scadenze:</strong> Ottimizzato il calcolo dei giorni rimanenti nei progetti per conteggiare solo i giorni feriali (lunedì-venerdì) ed escludere i weekend.</li>
                  <li>📊 <strong>Grafici Puliti:</strong> Rimossa la riga inutile "Ideale" dai grafici di progetto per dare più risalto al solo andamento Reale.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.9.1</h4>
                <ul style={noteUlStyle}>
                  <li>🔗 <strong>Finestra Scheda Globale:</strong> Ora se clicchi su una scheda dalla vista Progetti o da La Mia Giornata, la scheda si apre istantaneamente in sovraimpressione senza farti perdere la vista in cui ti trovi!</li>
                  <li>✉️ <strong>Link Email Corretti:</strong> Sistemati i formati dei link nelle notifiche email. <em>Nota: affinché i link puntino al gestionale corretto e non a localhost, è necessario salvare l'URL di Produzione nel pannello Impostazioni.</em></li>
                  <li>💬 <strong>Messaggi Email Puliti:</strong> Migliorata la formattazione dei messaggi di notifica email per essere più comprensibili.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.9.0</h4>
                <ul style={noteUlStyle}>
                  <li>🗑️ <strong>Elimina dall'Archivio:</strong> I pulsanti "Elimina" (bacheche, liste, progetti, schede) ora cancellano definitivamente dal DB.</li>
                  <li>🗜️ <strong>Impostazioni Compatte:</strong> Ridisegnata la pagina Impostazioni: meno spazi, testi concisi, tutto in una vista.</li>
                  <li>📖 <strong>Guida Dettagliata:</strong> Introdotta questa sezione manuale completa, divisa in schede logiche e navigabile.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.8.5</h4>
                <ul style={noteUlStyle}>
                  <li>🐛 <strong>Fix Banda Scura DEFINITIVO:</strong> Rimosso background dal kanbanContainer che causava il doppio gradiente sui clienti.</li>
                  <li>🔧 <strong>Navigazione Impostazioni:</strong> Tab principali sempre visibili anche nelle Impostazioni.</li>
                  <li>📐 <strong>Larghezza Colonne:</strong> Ripristinate le proporzioni corrette (flex: 1) nel Kanban.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.8.4</h4>
                <ul style={noteUlStyle}>
                  <li>🗜️ <strong>Ricerca Compatta:</strong> Barra di ricerca ridotta a lente espandibile. Tutte le opzioni stanno su singola riga.</li>
                  <li>🐛 <strong>Fix Altezza Safari:</strong> Risolto disallineamento background/header nelle colonne lunghe su Safari.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.8.3</h4>
                <ul style={noteUlStyle}>
                  <li>🔍 <strong>Zoom Kanban:</strong> Nuovo slider nelle Impostazioni per ingrandire/ridurre gli elementi nel Kanban.</li>
                  <li>🗜️ <strong>Barra Super-Compatta:</strong> Filtri e bottoni raggruppati per salvare spazio verticale.</li>
                  <li>✏️ <strong>Testi Intestazione:</strong> Sostituito "Utente \ Stato" con "Cliente | Stato".</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.8.0 - v2.8.1</h4>
                <ul style={noteUlStyle}>
                  <li>✨ <strong>Gestione Clienti:</strong> Rinomina, elimina, unisci clienti.</li>
                  <li>🎨 <strong>Colori Cliente:</strong> Assegnazione colore orizzontale su Kanban per riconoscimento immediato.</li>
                  <li>🔗 <strong>URL Produzione Email:</strong> Link notifiche corretti tramite impostazione URL base.</li>
                  <li>🎨 <strong>Ombreggiatura Celle:</strong> Rimossa ombra scura per omogeneità del colore cliente sulla riga.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.7.0</h4>
                <ul style={noteUlStyle}>
                  <li>✨ <strong>Finestra Progetto:</strong> Ridisegnato layout con colonna dettagli destra.</li>
                  <li>📊 <strong>Burn-up Chart:</strong> Il grafico roadmap mostra il vero avanzamento lineare verso scadenza.</li>
                  <li>📈 <strong>Percentuale Reale:</strong> Calcolo su micro-task conclusi, non solo su schede intere.</li>
                  <li>👥 <strong>Team Coinvolto:</strong> Avatar visivi dei collaboratori nella finestra progetto.</li>
                  <li>⏱️ <strong>Orologio Integrato:</strong> Data e ora sempre visibili nell'header in alto.</li>
                  <li>✏️ <strong>Rinomina Inline:</strong> Modifica rapida titolo scheda cliccandoci sopra.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.6.0</h4>
                <ul style={noteUlStyle}>
                  <li>✨ <strong>Checklist a 2 Livelli:</strong> Supporto per infiniti sotto-task indentati.</li>
                  <li>✏️ <strong>Rinomina Rapida:</strong> Clic per rinominare voci checklist istantaneamente.</li>
                  <li>⬆️⬇️ <strong>Riordinamento:</strong> Frecce per muovere voci su/giù.</li>
                </ul>
              </div>

              <div style={noteCardStyle}>
                <h4 style={noteHeaderStyle}>🚀 v2.5.0</h4>
                <ul style={noteUlStyle}>
                  <li>✨ <strong>AI Documenti:</strong> L'AI legge PDF/Excel e genera una SINGOLA scheda super-dettagliata con checklist, limitando le allucinazioni.</li>
                  <li>🐛 <strong>Bugfix Mia Giornata:</strong> Ripristinata la visualizzazione corretta delle scadenze e fix crash.</li>
                </ul>
              </div>

            </div>
          )}

        </div>
      </div>
    </div>
  );
}

// Stili condivisi
const anchorStyle = {
  background: 'transparent',
  border: 'none',
  color: 'var(--accent-primary)',
  textAlign: 'left',
  padding: '0.3rem 0',
  cursor: 'pointer',
  fontSize: '0.85rem',
  textDecoration: 'underline',
  textUnderlineOffset: '2px'
};

const sectionStyle = {
  scrollMarginTop: '20px'
};

const ulStyle = {
  paddingLeft: '1.2rem',
  marginTop: '0.5rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.4rem',
  fontSize: '0.9rem',
  color: 'var(--text-secondary)'
};

const noteCardStyle = {
  background: 'var(--bg-glass)',
  border: '1px solid var(--border-color)',
  borderRadius: '8px',
  padding: '0.8rem 1rem'
};

const noteHeaderStyle = {
  margin: '0 0 0.5rem 0',
  color: 'var(--text-primary)',
  fontSize: '1rem'
};

const noteUlStyle = {
  margin: 0,
  paddingLeft: '1.2rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.3rem',
  fontSize: '0.85rem',
  color: 'var(--text-secondary)'
};
