// ---- ID/EN i18n (cosmetic copy only; never affects game logic) ----
// English strings are the keys; ID holds the Indonesian translation.
// Missing keys fall back to English, so untranslated copy never breaks.
// Choice is remembered in localStorage; first visit follows the browser
// language (id* -> Indonesian, anything else -> English).

const LANG_KEY = 'tdd-lang';

let currentLang = 'en';

export function getInitialLang() {
  try {
    const saved = window.localStorage.getItem(LANG_KEY);
    if (saved === 'id' || saved === 'en') return saved;
  } catch {
    // storage unavailable — fall through to browser language
  }
  try {
    const nav = (window.navigator.language || '').toLowerCase();
    return nav.startsWith('id') ? 'id' : 'en';
  } catch {
    return 'en';
  }
}

export function setCurrentLang(lang) {
  currentLang = lang === 'id' ? 'id' : 'en';
  try {
    document.documentElement.lang = currentLang;
  } catch {
    // cosmetic only
  }
}

export function saveLang(lang) {
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // storage unavailable — choice just will not persist
  }
}

// t('Open a duel') / t('Join for {amount} GNOT', { amount })
export function t(en, vars) {
  let s = currentLang === 'id' ? ID[en] || en : en;
  if (vars) {
    Object.entries(vars).forEach(([k, v]) => {
      s = s.split(`{${k}}`).join(String(v));
    });
  }
  return s;
}

const ID = {
  // Header / tabs / wallet
  'Provably fair dice · real escrow': 'Dadu adil terbukti · escrow asli',
  'PvP Arena': 'Arena PvP',
  'House Table': 'Meja House',
  Soon: 'Segera',
  History: 'Riwayat',
  'How it works': 'Cara main',
  'Replay the intro tour': 'Putar ulang tur intro',
  Music: 'Musik',
  'Mobile · Read-only': 'Mobile · Hanya baca',
  'Get GNOT': 'Dapatkan GNOT',
  'How to buy GNOT on an exchange and withdraw it to your Adena wallet.':
    'Cara beli GNOT di exchange lalu withdraw ke wallet Adena kamu.',
  'Desktop required': 'Butuh desktop',
  'Connect Adena': 'Hubungkan Adena',
  'Install Adena': 'Pasang Adena',
  'Switch language': 'Ganti bahasa',
  Network: 'Jaringan',
  Mainnet: 'Mainnet',
  Testnet: 'Testnet',
  Faucet: 'Faucet',
  Wallet: 'Wallet',
  Balance: 'Saldo',
  Disconnect: 'Putuskan',
  'Copy address': 'Salin alamat',
  'Address copied.': 'Alamat tersalin.',
  'Wallet disconnected.': 'Wallet terputus.',
  'Real GNOT': 'GNOT asli',
  'Free faucet GNOT': 'GNOT faucet gratis',
  'Free testnet GNOT from the Onyx faucet.': 'GNOT testnet gratis dari faucet Onyx.',
  'Testnet mode — free faucet GNOT, no real value.':
    'Mode testnet — GNOT faucet gratis, tanpa nilai asli.',
  'Mainnet mode — real GNOT.': 'Mode mainnet — GNOT asli.',
  'Network switch failed: {msg}': 'Ganti jaringan gagal: {msg}',
  'Testnet mode (Onyx).': 'Mode testnet (Onyx).',
  'Duels and the House Table here use free faucet GNOT with no real value — perfect for trying the game. Switch to Mainnet in the header to play with real GNOT.':
    'Duel dan Meja House di sini memakai GNOT faucet gratis tanpa nilai asli — pas buat nyoba game-nya. Pindah ke Mainnet di header buat main dengan GNOT asli.',
  'Get free test GNOT': 'Ambil GNOT test gratis',
  'Testnet RPC is not responding right now.': 'RPC testnet sedang tidak merespons.',
  'Testnet RPC is slow right now.': 'RPC testnet sedang lambat.',
  'Play solo against the tavern bankroll. The house commits its secret before betting opens; your roll derives from both secrets. If the house never reveals, revealed bets win automatically at full payout. House edge ≈ 4.2%, shown in the open. You are on the Onyx testnet table, playing with free faucet GNOT.':
    'Main solo melawan bankroll tavern. House commit secret-nya sebelum pemasangan dibuka; lemparanmu diturunkan dari kedua secret. Kalau house tidak pernah reveal, bet yang sudah reveal menang otomatis dengan payout penuh. House edge ≈ 4,2%, ditampilkan terbuka. Kamu di meja testnet Onyx, bermain dengan GNOT faucet gratis.',
  'The House Table opens on mainnet once the keeper is ready to guard the table around the clock. It is live on the Onyx testnet right now — switch to Testnet in the header to play it with free faucet GNOT. PvP duels and the demo dice are open as usual.':
    'Meja House dibuka di mainnet begitu keeper siap menjaga meja 24 jam. Sekarang live di testnet Onyx — pindah ke Testnet di header buat main dengan GNOT faucet gratis. Duel PvP dan dadu demo tetap buka seperti biasa.',
  '· Onyx testnet realm · free faucet GNOT, no real value.':
    '· Realm testnet Onyx · GNOT faucet gratis, tanpa nilai asli.',
  'Note: the testnet RPC can be slow or stuck sometimes — if loading hangs, refresh in a bit. Duels settle on-chain.':
    'Catatan: RPC testnet kadang lambat atau macet — kalau loading menggantung, refresh sebentar lagi. Duel settle on-chain.',

  // Demo dice
  'Dice rolling': 'Dadu berputar',
  'Dice landing': 'Dadu mendarat',
  'Rolling…': 'Berputar…',
  'Landing…': 'Mendarat…',
  'Demo dice, no wallet needed': 'Dadu demo, tanpa wallet',
  'No wallet? Try the dice': 'Belum ada wallet? Coba dadunya',
  'Demo only': 'Hanya demo',
  '— a local random roll in your browser. Not on-chain, no wallet needed, no stakes or points. Real duels settle from both players\' secrets on Gno.land.':
    '— lemparan acak lokal di browser kamu. Bukan on-chain, tanpa wallet, tanpa stake atau poin. Duel asli settle dari secret kedua pemain di Gno.land.',
  'Throwing…': 'Melempar…',
  'Throw again (demo)': 'Lempar lagi (demo)',
  'Throw the dice (demo)': 'Lempar dadu (demo)',
  'Demo roll: {a} + {b} = {sum}': 'Hasil demo: {a} + {b} = {sum}',
  'Tap the button — sound on for the wooden thocks.':
    'Tekan tombolnya — nyalakan suara buat dengar bunyi dadunya.',

  // Outcomes / labels
  Victory: 'Menang',
  Defeat: 'Kalah',
  Settled: 'Selesai',
  'Tie — stakes refunded': 'Seri — stake dikembalikan',
  'Won by timeout — opponent never revealed': 'Menang timeout — lawan tidak pernah reveal',
  'Lost by timeout — you never revealed': 'Kalah timeout — kamu tidak pernah reveal',
  'No reveals — stakes refunded': 'Tidak ada yang reveal — stake dikembalikan',
  'Cancelled/expired — refunded': 'Dibatalkan/kedaluwarsa — dikembalikan',
  'Won {amount} GNOT': 'Menang {amount} GNOT',
  'No payout': 'Tidak ada payout',
  'House never revealed — full win paid': 'House tidak pernah reveal — menang penuh dibayar',
  'Stake refunded': 'Stake dikembalikan',
  'Forfeited — never revealed': 'Hangus — tidak pernah reveal',
  Open: 'Terbuka',
  'In reveal': 'Fase reveal',
  'Low (2–6)': 'Rendah (2–6)',
  Seven: 'Tujuh',
  'High (8–12)': 'Tinggi (8–12)',
  Round: 'Ronde',
  Type: 'Tipe',
  Result: 'Hasil',
  Pending: 'Menunggu',
  Roll: 'Lemparan',
  Payout: 'Payout',
  'Verified locally': 'Terverifikasi lokal',
  'Bet #{id}': 'Bet #{id}',
  'rolled {roll} · paid {amount} GNOT': 'hasil {roll} · dibayar {amount} GNOT',
  'paid {amount} GNOT': 'dibayar {amount} GNOT',
  pending: 'menunggu',

  // Result celebration
  'Duel result': 'Hasil duel',
  'Close result': 'Tutup hasil',
  vs: 'vs',
  'CONGRATULATIONS — YOU WON!': 'SELAMAT — KAMU MENANG!',
  'The tavern is yours tonight.': 'Tavern ini milikmu malam ini.',
  'SORRY, NOT YOUR DAY': 'MAAF, BUKAN HARIMU',
  'Luck has another table tonight.': 'Keberuntungan lagi di meja lain malam ini.',
  'The tavern keeps the peace — stakes returned.':
    'Tavern menjaga kedamaian — stake dikembalikan.',
  '{label} · Duel #{id}': '{label} · Duel #{id}',
  'Verified locally — dice recomputed from both secrets':
    'Terverifikasi lokal — dadu dihitung ulang dari kedua secret',
  'REMATCH · {amount} GNOT': 'REMATCH · {amount} GNOT',
  'NEW GAME': 'GAME BARU',

  // Waiting states
  'Searching for opponent…': 'Mencari lawan…',
  'Accept window closed — stake refundable': 'Jendela accept tutup — stake bisa direfund',
  'Waiting for opponent to reveal…': 'Menunggu lawan reveal…',
  'Reveal sent — waiting for on-chain confirmation…':
    'Reveal terkirim — menunggu konfirmasi on-chain…',
  'Reveal confirmed on-chain for duel #{id}.':
    'Reveal duel #{id} terkonfirmasi on-chain.',
  'Reveal for duel #{id} was sent but is not on-chain yet — if the button is still there, reveal again.':
    'Reveal duel #{id} terkirim tapi belum masuk on-chain — kalau tombolnya masih ada, reveal lagi ya.',
  'Reveal window closed — timeout claimable': 'Jendela reveal tutup — timeout bisa diklaim',
  'Matched — reveal before the deadline': 'Sudah matched — reveal sebelum deadline',
  'Waiting for the house to reveal…': 'Menunggu house reveal…',
  'House reveal window closed — settlement pending':
    'Jendela reveal house tutup — settlement menunggu',
  'Reveal before the deadline': 'Reveal sebelum deadline',
  'Bet placed — waiting for betting to close…':
    'Bet terpasang — menunggu betting tutup…',
  'Betting closed — reveal phase': 'Betting tutup — fase reveal',
  'Betting is closed for round #{id} — reveal phase. The next round opens after this one settles.':
    'Betting ronde #{id} sudah tutup — fase reveal. Ronde berikutnya buka setelah ronde ini settle.',
  'House already revealed for round #{id} — waiting for players to reveal.':
    'House sudah reveal ronde #{id} — menunggu pemain reveal.',
  'Round #{id} reveal window closed — settlement pending.':
    'Jendela reveal ronde #{id} tutup — settlement menunggu.',
  'No round active — you can open the next round.':
    'Tidak ada ronde aktif — lo bisa buka ronde berikutnya.',
  'Round #{id} is in betting — open/reveal stay locked until betting closes ({n} blocks).':
    'Ronde #{id} lagi betting — open/reveal terkunci sampai betting tutup ({n} blok).',
  'Round #{id} betting closed — reveal the house now.':
    'Betting ronde #{id} tutup — reveal house sekarang.',
  'Round #{id} reveal window closed — close the stuck round to settle it.':
    'Jendela reveal ronde #{id} tutup — tutup ronde macet buat settle.',
  'House already revealed — waiting for players to reveal.':
    'House sudah reveal — menunggu pemain reveal.',

  // Intro
  'Welcome to the Tavern': 'Selamat datang di Tavern',
  'Two-player dice duels with real stakes escrowed on-chain. Face a real human in the PvP Arena, or play solo against the tavern bankroll at the House Table.':
    'Duel dadu dua pemain dengan stake asli yang di-escrow on-chain. Lawan manusia asli di Arena PvP, atau main solo melawan bankroll tavern di Meja House.',
  'Fair, proven on-chain': 'Adil, terbukti on-chain',
  'Your secret is your arena ticket. Before any roll, only its hash is locked on-chain — nobody can peek or swap it. Both secrets together decide the dice, so neither side can rig the result.':
    'Secret kamu adalah tiket arenamu. Sebelum lemparan apa pun, hanya hash-nya yang dikunci on-chain — tidak ada yang bisa mengintip atau menukarnya. Kedua secret bersama-sama menentukan dadu, jadi tidak ada pihak yang bisa mengatur hasil.',
  'Two ways to play': 'Dua cara bermain',
  'PvP: open a duel and the tavern searches for your opponent (about five minutes, then your stake refunds automatically). House: bet Low, Seven, or High against the bankroll — the keeper is bound by the same commitment, and if the house never reveals, revealed bets win in full.':
    'PvP: buka duel dan tavern mencarikan lawanmu (sekitar lima menit, lalu stake-mu refund otomatis). House: pasang Rendah, Tujuh, atau Tinggi melawan bankroll — keeper terikat commitment yang sama, dan kalau house tidak pernah reveal, bet yang sudah reveal menang penuh.',
  'Ready?': 'Siap?',
  'Connect the Adena wallet on desktop, back up your secret when prompted, and roll. PvP duels run on Gno.land mainnet with real GNOT; the House Table is coming soon on mainnet.':
    'Hubungkan wallet Adena di desktop, backup secret saat diminta, lalu lempar. Duel PvP jalan di mainnet Gno.land dengan GNOT asli; Meja House segera hadir di mainnet.',
  Introduction: 'Perkenalan',
  'Step {n} of {total}': 'Langkah {n} dari {total}',
  Skip: 'Lewati',
  Back: 'Kembali',
  Next: 'Lanjut',
  PLAY: 'MAIN',

  // Toasts / actions
  'Chain read failed: {msg}': 'Baca chain gagal: {msg}',
  'Connected {addr}': 'Terhubung {addr}',
  'Connect your Adena wallet first.': 'Hubungkan wallet Adena kamu dulu.',
  '{label} — approve in Adena…': '{label} — setujui di Adena…',
  '{label} confirmed': '{label} terkonfirmasi',
  '{label} failed: {msg}': '{label} gagal: {msg}',
  'Wait for the current transaction first.': 'Tunggu transaksi yang sedang jalan dulu.',
  'Enter a positive stake.': 'Masukkan stake yang positif.',
  'Open rematch duel': 'Buka duel rematch',
  'Open duel': 'Buka duel',
  'Rematch duel #{id} is open at {amount} GNOT — tell {addr} to join before the window closes.':
    'Duel rematch #{id} terbuka di {amount} GNOT — kabari {addr} buat join sebelum jendelanya tutup.',
  'Duel #{id} is open. Secret saved in this browser.':
    'Duel #{id} terbuka. Secret tersimpan di browser ini.',
  'Duel opened but id not returned — check the list and keep your backup secret.':
    'Duel terbuka tapi id tidak kembali — cek daftarnya dan simpan backup secret kamu.',
  'Join duel #{id}': 'Join duel #{id}',
  'Matched! Reveal your secret before the deadline.':
    'Matched! Reveal secret kamu sebelum deadline.',
  'Secret not found in this browser. Use Restore.':
    'Secret tidak ditemukan di browser ini. Pakai Restore.',
  'Secret does not match the on-chain commitment for duel #{id}. Reveal blocked — use Restore with your backup secret.':
    'Secret tidak cocok dengan commitment on-chain duel #{id}. Reveal diblokir — pakai Restore dengan backup secret kamu.',
  'Secret does not match the on-chain commitment for bet #{id}. Reveal blocked — use Restore with your backup secret.':
    'Secret tidak cocok dengan commitment on-chain bet #{id}. Reveal diblokir — pakai Restore dengan backup secret kamu.',
  'Could not verify secret on-chain: {msg}': 'Tidak bisa verifikasi secret on-chain: {msg}',
  'Reveal duel #{id}': 'Reveal duel #{id}',
  'Paste your backup secret for {kind} #{id}:': 'Tempel backup secret {kind} #{id} kamu:',
  'Secret restored in this browser.': 'Secret dipulihkan di browser ini.',
  'No active house round.': 'Tidak ada ronde house yang aktif.',
  'Minimum house stake is 100 ugnot.': 'Stake house minimum 100 ugnot.',
  'Place house bet': 'Pasang bet house',
  'Bet #{id} placed. Reveal after betting closes.':
    'Bet #{id} terpasang. Reveal setelah pemasangan tutup.',
  'Reveal bet #{id}': 'Reveal bet #{id}',
  'Refund duel #{id}': 'Refund duel #{id}',
  'Cancel duel #{id}': 'Batalkan duel #{id}',
  'Claim timeout #{id}': 'Klaim timeout #{id}',
  'Secret copied.': 'Secret tersalin.',
  'Preview only — connect your wallet and finish a real duel to rematch.':
    'Hanya preview — hubungkan wallet dan selesaikan duel asli buat rematch.',
  'Desktop required for gameplay. Tavern Dice Duel can be explored on mobile, but connecting an Adena wallet and playing require a desktop browser with the Adena extension.':
    'Butuh desktop buat bermain. Tavern Dice Duel bisa dijelajahi di mobile, tapi menghubungkan wallet Adena dan bermain butuh browser desktop dengan ekstensi Adena.',

  // Banners / loading
  'Desktop required for gameplay.': 'Butuh desktop buat bermain.',
  'Tavern Dice Duel can be explored on mobile, but connecting an Adena wallet and playing require a desktop browser with the Adena extension.':
    'Tavern Dice Duel bisa dijelajahi di mobile, tapi menghubungkan wallet Adena dan bermain butuh browser desktop dengan ekstensi Adena.',
  'Mainnet RPC is not responding right now.': 'RPC mainnet sedang tidak merespons.',
  'Mainnet RPC is slow right now.': 'RPC mainnet sedang lambat.',
  'The RPC can be slow or stuck sometimes — if loading hangs, refresh in a bit. Duels settle on-chain, so your stakes stay safe either way.':
    'RPC kadang lambat atau macet — kalau loading menggantung, refresh sebentar lagi. Duel settle on-chain, jadi stake kamu tetap aman.',
  'Reading the chain…': 'Membaca chain…',

  // Daily quests
  'Daily Quests': 'Quest Harian',
  '{done}/{total} done · resets at midnight': '{done}/{total} selesai · reset tengah malam',
  'Play 1 duel': 'Main 1 duel',
  'Win 1 duel': 'Menang 1 duel',
  'Rematch 1 time': 'Rematch 1 kali',
  Done: 'Selesai',
  'Just for fun — no token rewards, progress is saved in this browser.':
    'Buat seru-seruan aja — tanpa hadiah token, progres tersimpan di browser ini.',

  // PvP
  'PvP Dice Duel': 'Duel Dadu PvP',
  'Both duelists escrow GNOT and commit a secret hash. After both reveal, the dice derive from both secrets — higher two-dice sum takes the pot minus a 1% tavern fee. Ties refund. Never reveal, and your opponent claims the pot.':
    'Kedua pemain meng-escrow GNOT dan commit hash secret. Setelah keduanya reveal, dadu diturunkan dari kedua secret — jumlah dua dadu tertinggi mengambil pot dikurangi fee tavern 1%. Seri refund. Tidak reveal, lawanmu mengklaim pot.',
  'Stake (GNOT)': 'Stake (GNOT)',
  'Open a duel': 'Buka duel',
  'Open duels': 'Duel terbuka',
  'None right now — open one above.': 'Belum ada — buka satu di atas.',
  'Duel #{id}': 'Duel #{id}',
  Challenger: 'Penantang',
  Status: 'Status',
  'Expired — refundable': 'Kedaluwarsa — bisa direfund',
  'Claim my refund': 'Klaim refund saya',
  'Refund challenger': 'Refund penantang',
  'Cancel & refund': 'Batal & refund',
  'Join for {amount} GNOT': 'Join seharga {amount} GNOT',
  'My duels': 'Duel saya',
  'You have no duels yet.': 'Kamu belum punya duel.',
  'Showing latest 3 — see all in History': 'Menampilkan 3 terakhir — lihat semua di Riwayat',
  Opponent: 'Lawan',
  'Reveal deadline': 'Deadline reveal',
  '{n} blocks left': 'sisa {n} blok',
  'passed — timeout claimable': 'lewat — timeout bisa diklaim',
  You: 'Kamu',
  'Reveal my secret': 'Reveal secret saya',
  'Restore secret': 'Pulihkan secret',
  'Claim timeout': 'Klaim timeout',

  // House
  'Coming Soon': 'Segera Hadir',
  'Play solo against the tavern bankroll. The house commits its secret before betting opens; your roll derives from both secrets. If the house never reveals, revealed bets win automatically at full payout. House edge ≈ 4.2%, shown in the open. The House Table is testnet-only for now — mainnet is coming soon, once the keeper is ready to guard the table around the clock.':
    'Main solo melawan bankroll tavern. House commit secret-nya sebelum pemasangan dibuka; lemparanmu diturunkan dari kedua secret. Kalau house tidak pernah reveal, bet yang sudah reveal menang otomatis dengan payout penuh. House edge ≈ 4,2%, ditampilkan terbuka. Meja House sementara hanya testnet — mainnet segera hadir, begitu keeper siap menjaga meja 24 jam.',
  'The House Table opens on mainnet once the keeper is ready to guard the table around the clock. It is live on testnet only for now — no rounds are being opened, so there is nothing to bet on here yet. PvP duels and the demo dice are open as usual.':
    'Meja House dibuka di mainnet begitu keeper siap menjaga meja 24 jam. Sementara hanya live di testnet — tidak ada ronde yang dibuka, jadi belum ada yang bisa dipasang di sini. Duel PvP dan dadu demo tetap buka seperti biasa.',
  Bankroll: 'Bankroll',
  Reserved: 'Tercadangkan',
  'none active': 'tidak ada yang aktif',
  'Betting closes': 'Pemasangan tutup',
  '{n} blocks': '{n} blok',
  'Place a bet': 'Pasang bet',
  'pays {mult}': 'bayar {mult}',
  'Win returns {amount} GNOT': 'Menang kembali {amount} GNOT',
  'Place bet': 'Pasang bet',
  'No house round is open right now — the keeper opens the next one soon. PvP duels are open as usual.':
    'Belum ada ronde house yang buka — keeper membuka ronde berikutnya sebentar lagi. Duel PvP tetap buka seperti biasa.',
  'Keeper panel (owner wallet)': 'Panel keeper (wallet owner)',
  'Only your owner wallet sees this. Open a round to take bets, reveal after betting closes, then open the next one.':
    'Cuma wallet owner lo yang lihat ini. Buka ronde buat terima bet, reveal setelah betting tutup, lalu buka ronde berikutnya.',
  'Open house round': 'Buka ronde house',
  'Reveal house': 'Reveal house',
  'Close stuck round': 'Tutup ronde macet',
  'A house round is already active.': 'Ronde house sudah aktif.',
  'House round #{id} open for bets.': 'Ronde house #{id} buka buat bet.',
  'Betting is still open — reveal after it closes.': 'Betting masih buka — reveal setelah tutup.',
  'House secret not found in this browser. Use Restore.': 'Secret house tidak ada di browser ini. Pakai Restore.',
  'Reveal house round #{id}': 'Reveal ronde house #{id}',
  'Close house round #{id}': 'Tutup ronde house #{id}',
  'Active bets': 'Bet aktif',
  'None active right now — settled bets live in Bet history below.':
    'Tidak ada yang aktif — bet selesai ada di Riwayat bet di bawah.',
  'Bet history': 'Riwayat bet',
  'Nothing settled yet — your results will live here.':
    'Belum ada yang selesai — hasilmu akan ada di sini.',

  // How it works
  'How Tavern Dice Duel works': 'Cara kerja Tavern Dice Duel',
  'Tavern Dice Duel is a provably fair dice game on Gno.land mainnet. Every stake is escrowed by the on-chain realm — no operator holds your funds, and every roll can be verified by anyone on gnoweb. PvP duels use real GNOT; the House Table is live on testnet only and coming soon on mainnet.':
    'Tavern Dice Duel adalah game dadu adil terbukti di mainnet Gno.land. Setiap stake di-escrow oleh realm on-chain — tidak ada operator yang memegang danamu, dan setiap lemparan bisa diverifikasi siapa pun di gnoweb. Duel PvP memakai GNOT asli; Meja House hanya live di testnet dan segera hadir di mainnet.',
  'The fairness trick: commit, then reveal': 'Trik keadilannya: commit, lalu reveal',
  'Dice on a blockchain need randomness nobody can rig. We use commit–reveal: each player first publishes only a hash (commitment) of a secret generated in their browser. After both sides are locked in, they reveal the secrets, and the dice are derived from both secrets together. Neither side can change their secret after seeing the other\'s, and neither secret alone decides the roll.':
    'Dadu di blockchain butuh keacakan yang tidak bisa diatur siapa pun. Kami pakai commit–reveal: tiap pemain pertama hanya menerbitkan hash (commitment) dari secret yang dibuat di browser-nya. Setelah kedua pihak terkunci, mereka reveal secret-nya, dan dadu diturunkan dari kedua secret bersama-sama. Tidak ada pihak yang bisa mengganti secret setelah melihat punya lawan, dan satu secret saja tidak menentukan lemparan.',
  'Commit.': 'Commit.',
  'Your secret stays in your browser; only its hash goes on-chain.':
    'Secret kamu tetap di browser; hanya hash-nya yang masuk on-chain.',
  'Escrow.': 'Escrow.',
  'Both stakes are locked by the realm contract.': 'Kedua stake dikunci oleh kontrak realm.',
  'Reveal.': 'Reveal.',
  'Secrets are published and checked against the hashes.':
    'Secret diterbitkan dan dicek terhadap hash-nya.',
  'Settle.': 'Settle.',
  'The contract derives the dice and pays the winner automatically.':
    'Kontrak menurunkan dadu dan membayar pemenang otomatis.',
  'If a player never reveals, the timeout rules decide: the player who revealed claims the pot; if neither reveals, both stakes are refunded.':
    'Kalau pemain tidak pernah reveal, aturan timeout yang menentukan: pemain yang reveal mengklaim pot; kalau tidak ada yang reveal, kedua stake direfund.',
  'PvP Arena — player vs player': 'Arena PvP — pemain vs pemain',
  'Open a duel with a stake, or join an open duel from the list.':
    'Buka duel dengan stake, atau join duel terbuka dari daftar.',
  'Back up your secret when prompted — losing it before revealing loses the duel on timeout.':
    'Backup secret saat diminta — kehilangannya sebelum reveal membuatmu kalah duel karena timeout.',
  'Once matched, both players reveal before the deadline (100 blocks).':
    'Begitu matched, kedua pemain reveal sebelum deadline (100 blok).',
  'Higher two-dice sum wins the pot minus a 1% tavern fee. Ties refund both stakes.':
    'Jumlah dua dadu tertinggi menang pot dikurangi fee tavern 1%. Seri refund kedua stake.',
  'PvP is fully operatorless: there is no house, no bot opponent, and no server that can influence the result. An open duel waits about five minutes (90 blocks) for a real opponent; if nobody accepts in time, the stake becomes refundable by anyone and returns to the challenger in full — your GNOT is never stranded waiting. Before you reveal, the app checks your secret against the commitment stored on-chain, so a wrong secret is caught before it can cost you the duel.':
    'PvP sepenuhnya tanpa operator: tidak ada house, tidak ada lawan bot, dan tidak ada server yang bisa memengaruhi hasil. Duel terbuka menunggu sekitar lima menit (90 blok) untuk lawan asli; kalau tidak ada yang accept tepat waktu, stake bisa direfund siapa pun dan kembali penuh ke penantang — GNOT kamu tidak pernah terdampar menunggu. Sebelum reveal, app mengecek secret kamu terhadap commitment yang tersimpan on-chain, jadi secret yang salah ketahuan sebelum membuatmu kalah duel.',
  'House Table — play against the bankroll': 'Meja House — main melawan bankroll',
  'The house commits its secret first, before betting opens.':
    'House commit secret-nya dulu, sebelum pemasangan dibuka.',
  'Bet on': 'Pasang di',
  'or': 'atau',
  'When betting closes, reveal your secret; the house reveals theirs.':
    'Saat pemasangan tutup, reveal secret kamu; house reveal punya mereka.',
  'Your roll derives from both secrets and the round pays out from the bankroll.':
    'Lemparanmu diturunkan dari kedua secret dan ronde membayar dari bankroll.',
  'The house edge is about 4.2%, shown in the open. The keeper who runs the house cannot cheat: the house secret is bound by its commitment before you bet, and if the house ever fails to reveal, every revealed bet wins automatically at full payout. Unrevealed bets are refunded.':
    'House edge sekitar 4,2%, ditampilkan terbuka. Keeper yang menjalankan house tidak bisa curang: secret house terikat commitment-nya sebelum kamu pasang, dan kalau house gagal reveal, setiap bet yang sudah reveal menang otomatis dengan payout penuh. Bet yang tidak reveal direfund.',
  'Good to know': 'Perlu diketahui',
  'Desktop + the Adena wallet extension are required to play; mobile is read-only.':
    'Desktop + ekstensi wallet Adena wajib buat bermain; mobile hanya baca.',
  'Your secret is generated locally and stored only in your browser — back it up.':
    'Secret kamu dibuat lokal dan hanya tersimpan di browser — backup ya.',
  'Every duel, bet, and payout is public on-chain and verifiable on gnoweb.':
    'Setiap duel, bet, dan payout publik on-chain dan bisa diverifikasi di gnoweb.',
  'After a duel settles, the app shows both dice pairs and recomputes them locally from the two revealed secrets — look for the “Verified locally” badge.':
    'Setelah duel settle, app menampilkan kedua pasangan dadu dan menghitung ulang lokal dari dua secret yang ter-reveal — cari badge “Terverifikasi lokal”.',
  'PvP duels run on mainnet with real GNOT — only stake what you can afford to lose. The House Table is coming soon on mainnet.':
    'Duel PvP jalan di mainnet dengan GNOT asli — pasang hanya yang sanggup kamu relakan. Meja House segera hadir di mainnet.',

  // History / footer
  'Recent settled duels': 'Duel selesai terbaru',
  'No settled duels yet.': 'Belum ada duel selesai.',
  Pot: 'Pot',
  'My house bets': 'Bet house saya',
  'No house bets yet.': 'Belum ada bet house.',
  Realm: 'Realm',
  '· PvP live on mainnet with real GNOT · House Table coming soon on mainnet.':
    '· PvP live di mainnet dengan GNOT asli · Meja House segera hadir di mainnet.',
  'Note: the mainnet RPC can be slow or stuck sometimes — if loading hangs, refresh in a bit. Duels settle on-chain.':
    'Catatan: RPC mainnet kadang lambat atau macet — kalau loading menggantung, refresh sebentar lagi. Duel settle on-chain.',

  // Get GNOT modal
  'PvP duels run on Gno.land mainnet with real GNOT. There is no mainnet faucet — buy GNOT on an exchange, then withdraw it to your Adena wallet.':
    'Duel PvP jalan di mainnet Gno.land dengan GNOT asli. Tidak ada faucet mainnet — beli GNOT di exchange, lalu withdraw ke wallet Adena kamu.',
  'Buy GNOT on an exchange that lists it, for example HTX, MEXC, or KuCoin.':
    'Beli GNOT di exchange yang me-listing-nya, misalnya HTX, MEXC, atau KuCoin.',
  'Install the Adena wallet extension and copy your Gno.land (g1…) address.':
    'Pasang ekstensi wallet Adena dan salin alamat Gno.land (g1…) kamu.',
  'Withdraw GNOT from the exchange to that address on the Gno.land network.':
    'Withdraw GNOT dari exchange ke alamat itu di jaringan Gno.land.',
  'Double-check the address before confirming — withdrawals cannot be reversed. Withdrawing to your own wallet needs no memo or tag; a memo is only for deposits into an exchange.':
    'Cek ulang alamatnya sebelum konfirmasi — withdraw tidak bisa dibatalkan. Withdraw ke wallet sendiri tidak butuh memo atau tag; memo hanya untuk deposit ke exchange.',
  'Wait for the withdrawal to land, connect Adena here, and open a duel.':
    'Tunggu withdraw-nya masuk, hubungkan Adena di sini, lalu buka duel.',
  'Got it': 'Paham',

  // Backup modal
  'Back up your secret': 'Backup secret kamu',
  'Your {kind} secret is generated in this browser and stored only here. If you lose it before revealing, you lose the {kind2} on timeout — nobody can recover it for you.':
    'Secret {kind} kamu dibuat di browser ini dan hanya tersimpan di sini. Kalau hilang sebelum reveal, kamu kalah {kind2} karena timeout — tidak ada yang bisa memulihkannya untukmu.',
  'Copy secret': 'Salin secret',
  Download: 'Unduh',
  'Saved — continue': 'Sudah disimpan — lanjut',
  Cancel: 'Batal',
};
