(function () {
    "use strict";

    const phrases = {
        "Previous letter": "Huruf sebelumnya", "Next letter": "Huruf berikutnya",
        "Preparing signing…": "Menyiapkan isyarat…",
        "Camera is off.": "Kamera mati.", "Stop camera": "Hentikan kamera",
        "Camera is on. Connecting to recognition…": "Kamera aktif. Menghubungkan layanan pengenalan…",
        "Camera is on. Recognition is paused briefly.": "Kamera aktif. Pengenalan dijeda sebentar.",
        "Recognized text": "Teks yang dikenali", "Recognized letters appear here": "Huruf yang dikenali muncul di sini",
        "Space": "Spasi", "Backspace": "Hapus satu karakter",
        "Fingerspell one letter at a time. Lower your hands between repeated letters. Camera frames are sent to the local recognition service while the camera is on.": "Eja satu huruf setiap kali. Turunkan tangan sebelum mengulang huruf yang sama. Gambar kamera dikirim ke layanan pengenalan lokal saat kamera aktif.",
        "Camera access requires localhost or a secure HTTPS page.": "Akses kamera memerlukan localhost atau halaman HTTPS yang aman.",
        "Requesting camera access…": "Meminta akses kamera…",
        "Camera access was denied or the camera is unavailable.": "Akses kamera ditolak atau kamera tidak tersedia.",
        "Show a clear hand sign to the camera.": "Tunjukkan isyarat tangan dengan jelas ke kamera.",
        "Recognition service unavailable. Check that the local service is running.": "Layanan pengenalan tidak tersedia. Periksa apakah layanan lokal berjalan.",
        "Move to draft": "Pindahkan ke draf", "Publish": "Terbitkan",
        "Publish this course for learners?": "Terbitkan kursus ini untuk pelajar?",
        "Move this course to draft? Learners will no longer see it.": "Pindahkan kursus ini ke draf? Pelajar tidak akan melihatnya lagi.",
        "Course published.": "Kursus berhasil diterbitkan.", "Course moved to draft.": "Kursus dipindahkan ke draf.",
        "Explore the project's A–Z pose previews. These drafts need review by BISINDO signers and may differ by region.": "Jelajahi pratinjau pose A–Z proyek ini. Draf ini perlu ditinjau oleh pengguna BISINDO dan dapat berbeda menurut daerah.",
        "Project pose preview · awaiting BISINDO review.": "Pratinjau pose proyek · menunggu peninjauan BISINDO.",
        "Clear history": "Hapus riwayat", "History cleared.": "Riwayat berhasil dihapus.",
        "Clear all your activity history? This cannot be undone. Your saved phrases and learning progress will remain.": "Hapus seluruh riwayat aktivitas? Tindakan ini tidak dapat dibatalkan. Frasa tersimpan dan progres belajar tetap ada.",
        "About": "Tentang", "Features": "Fitur", "Translator": "Penerjemah", "How it works": "Cara kerja", "Developers": "Pengembang", "Log in": "Masuk",
        "Connecting beyond languages": "Menghubungkan lintas bahasa", "LANGUAGE • ACCESSIBILITY • CONNECTION": "BAHASA • AKSESIBILITAS • KONEKSI",
        "Every voice": "Setiap suara", "deserves to connect.": "layak terhubung.",
        "Making communication more inclusive by bringing sign languages and spoken languages closer together.": "Mewujudkan komunikasi yang lebih inklusif dengan mendekatkan bahasa isyarat dan bahasa lisan.",
        "Get started": "Mulai", "Discover JALIN": "Kenali JALIN", "Communication without barriers.": "Komunikasi tanpa hambatan.",
        "A MORE CONNECTED WORLD": "DUNIA YANG LEBIH TERHUBUNG", "Language should bring people together,": "Bahasa seharusnya menyatukan orang,", "not leave anyone out.": "bukan mengecualikan siapa pun.",
        "One place.": "Satu tempat.", "More ways to connect.": "Lebih banyak cara untuk terhubung.", "Explore tools designed to make learning and everyday communication feel more accessible.": "Jelajahi alat yang dirancang agar belajar dan komunikasi sehari-hari lebih mudah diakses.",
        "Sign language": "Bahasa isyarat", "translator": "penerjemah", "A space for sign-language communication support. Translation features will be introduced as the project develops.": "Ruang untuk mendukung komunikasi bahasa isyarat. Fitur penerjemahan akan hadir seiring perkembangan proyek.", "Explore translator": "Jelajahi penerjemah",
        "Language learning": "Belajar bahasa", "Build language skills through clear, approachable learning experiences.": "Tingkatkan kemampuan bahasa melalui pengalaman belajar yang jelas dan mudah diikuti.", "Start learning": "Mulai belajar",
        "Sign dictionary": "Kamus bahasa isyarat", "Explore signs and their meanings in an organized learning space.": "Pelajari isyarat dan maknanya dalam ruang belajar yang teratur.", "Browse dictionary": "Lihat kamus",
        "Try it now.": "Coba sekarang.", "No account needed.": "Tidak perlu akun.", "Type a word or phrase and follow it letter by letter. The translator is free and open to everyone.": "Ketik kata atau frasa, lalu ikuti huruf demi huruf. Penerjemah ini gratis dan terbuka untuk semua.",
        "Text to sign": "Teks ke isyarat", "Sign to text": "Isyarat ke teks", "Type a word or short phrase": "Ketik kata atau frasa singkat", "Play signing": "Putar isyarat", "Clear": "Bersihkan",
        "Letter-by-letter preview. Full-phrase signing connects with the translator service.": "Pratinjau huruf demi huruf. Isyarat untuk frasa lengkap akan terhubung ke layanan penerjemah.",
        "Camera preview": "Pratinjau kamera", "Sign to text needs the translator service.": "Isyarat ke teks memerlukan layanan penerjemah.", "Start camera": "Mulai kamera", "Your signing avatar appears here": "Avatar bahasa isyarat akan muncul di sini", "Ready": "Siap", "Stopped.": "Dihentikan.", "Finished.": "Selesai.",
        "THE IDEA BEHIND JALIN": "GAGASAN DI BALIK JALIN", "Connection starts": "Koneksi dimulai", "with": "dengan", "understanding.": "saling memahami.",
        "JALIN brings communication, accessibility, and language learning into one welcoming platform.": "JALIN menyatukan komunikasi, aksesibilitas, dan pembelajaran bahasa dalam satu platform yang ramah.", "Join the journey": "Bergabung", "A welcoming space to learn languages and connect with one another through sign and spoken language.": "Ruang yang ramah untuk belajar bahasa dan saling terhubung melalui bahasa isyarat dan bahasa lisan.",
        "Explore": "Jelajahi", "Sign language translator": "Penerjemah bahasa isyarat", "About JALIN": "Tentang JALIN", "Connecting beyond language.": "Menghubungkan lintas bahasa.",
        "WELCOME BACK": "SELAMAT DATANG KEMBALI", "Log in to JALIN": "Masuk ke JALIN", "Continue your journey of connection.": "Lanjutkan perjalanan koneksimu.", "Email address": "Alamat email", "Password": "Kata sandi", "Remember me": "Ingat saya", "Forgot password?": "Lupa kata sandi?", "New to JALIN?": "Baru di JALIN?", "Create an account": "Buat akun", "JOIN JALIN": "GABUNG DENGAN JALIN", "Start connecting beyond language.": "Mulai terhubung melampaui bahasa.", "Full name": "Nama lengkap", "Create account": "Buat akun", "Already have an account?": "Sudah punya akun?", "ACCOUNT RECOVERY": "PEMULIHAN AKUN", "Enter your email address to continue.": "Masukkan alamat email untuk melanjutkan.", "Continue": "Lanjutkan", "Remember your password?": "Ingat kata sandi?", "Back to login": "Kembali ke halaman masuk", "VERIFY YOUR EMAIL": "VERIFIKASI EMAIL", "Enter your code": "Masukkan kode", "We sent a 6-digit code to your email address.": "Kami mengirim kode 6 digit ke alamat emailmu.", "6-digit code": "Kode 6 digit", "Verify and continue": "Verifikasi dan lanjutkan", "Didn’t get it?": "Belum menerima kode?", "Resend code": "Kirim ulang kode", "Choose a new password": "Buat kata sandi baru", "Enter the code we emailed you and a new password.": "Masukkan kode dari email dan kata sandi baru.", "New password": "Kata sandi baru", "Change password": "Ubah kata sandi", "CONNECTING BEYOND LANGUAGE": "MENGHUBUNGKAN LINTAS BAHASA",
        "OUR TEAM": "TIM KAMI", "Meet": "Kenali", "We are a collaborative development team responsible for designing, developing, testing, and delivering innovative web solutions. We combine technical development, creative design, and user-focused research to create functional and meaningful digital experiences.": "Kami adalah tim pengembang kolaboratif yang merancang, mengembangkan, menguji, dan menghadirkan solusi web inovatif. Kami menggabungkan pengembangan teknis, desain kreatif, dan riset yang berfokus pada pengguna untuk menciptakan pengalaman digital yang fungsional dan bermakna.", "Team Leader & Lead Developer": "Ketua Tim & Pengembang Utama", "Project leadership & management": "Kepemimpinan & manajemen proyek", "Backend development": "Pengembangan backend", "Database & system architecture": "Arsitektur basis data & sistem", "API integration and GitHub management": "Integrasi API & pengelolaan GitHub", "Technical decisions and debugging": "Keputusan teknis & penelusuran bug",
        "UI Designer & Frontend Developer": "Desainer UI & Pengembang Frontend", "UI/UX design implementation": "Penerapan desain UI/UX", "Website layout and visual design": "Tata letak dan desain visual situs", "Frontend development": "Pengembangan frontend", "Responsive design": "Desain responsif", "Interactive components": "Komponen interaktif", "UX Researcher, QA & Documentation": "Peneliti UX, QA & Dokumentasi", "User research and needs analysis": "Riset pengguna dan analisis kebutuhan", "UX evaluation": "Evaluasi UX", "Quality assurance and testing": "Penjaminan kualitas dan pengujian", "Bug identification": "Identifikasi bug", "Documentation and proposal preparation": "Dokumentasi dan penyusunan proposal", "BUILT AND DESIGNED WITH": "DIBANGUN DAN DIRANCANG DENGAN", "JavaScript": "JavaScript", "JALIN combines a responsive frontend with a PHP API and MySQL database for accounts, courses, and learning progress.": "JALIN menggabungkan frontend responsif dengan API PHP dan basis data MySQL untuk akun, kursus, dan progres belajar.",
        "Dashboard": "Dasbor", "Learn Languages": "Belajar Bahasa", "Activity History": "Riwayat Aktivitas", "My Profile": "Profil Saya", "Settings": "Pengaturan", "Communicate": "Berkomunikasi", "Discover": "Jelajahi", "Learn": "Belajar", "Account": "Akun", "Your journey": "Perjalananmu", "Profile": "Profil", "Website Management": "Pengelolaan Situs", "Platform Management": "Pengelolaan Platform", "Platform Overview": "Ringkasan Platform", "User Management": "Pengelolaan Pengguna", "Course Management": "Pengelolaan Kursus", "Admin Dashboard": "Dasbor Admin", "Superadmin Dashboard": "Dasbor Superadmin", "Total Users": "Jumlah Pengguna", "Admins": "Admin", "Total Courses": "Jumlah Kursus", "Draft Courses": "Kursus Draf", "Learning Content": "Konten Pembelajaran", "Create Course": "Buat Kursus", "Create New Course": "Buat Kursus Baru", "Manage Courses": "Kelola Kursus", "Manage All Courses": "Kelola Semua Kursus", "All Users": "Semua Pengguna", "Create Admin": "Buat Akun Admin", "Manage User Roles": "Kelola Peran Pengguna", "Role & Permission Management": "Pengelolaan Peran & Izin", "Search, filter, change roles": "Cari, filter, ubah peran", "Add new admin accounts": "Tambahkan akun admin", "Assign platform roles": "Tetapkan peran platform", "Edit and publish courses": "Edit dan publikasikan kursus", "Courses awaiting review": "Kursus yang menunggu ditinjau", "published": "dipublikasikan", "drafts": "draf", "New Course": "Kursus Baru", "Recent Courses": "Kursus Terbaru", "Quick Actions": "Aksi Cepat", "Overview": "Ringkasan", "No courses yet. Create the first one with \"New Course\".": "Belum ada kursus. Buat kursus pertama dengan \"Kursus Baru\".", "No platform activity yet.": "Belum ada aktivitas platform.", "You don’t have access to": "Kamu tidak memiliki akses ke", "Your role doesn’t include this. If you think that’s a mistake, ask a superadmin.": "Peranmu tidak mencakup akses ini. Jika menurutmu ini keliru, hubungi superadmin.", "Back to dashboard": "Kembali ke dasbor", "Loading": "Memuat", "Try again": "Coba lagi", "Save changes": "Simpan perubahan", "Cancel": "Batal", "Delete": "Hapus", "Edit": "Edit", "Search": "Cari", "All": "Semua", "Published": "Dipublikasikan", "Draft": "Draf", "Name": "Nama", "Role": "Peran", "Status": "Status", "Created": "Dibuat", "Last login": "Terakhir masuk", "Actions": "Aksi", "User": "Pengguna", "Admin": "Admin", "Superadmin": "Superadmin", "Active": "Aktif", "Suspended": "Ditangguhkan", "No users found.": "Pengguna tidak ditemukan.", "Create an admin account": "Buat akun admin", "Account created.": "Akun berhasil dibuat.", "Try again later.": "Coba lagi nanti.", "Translate site": "Terapkan bahasa", "Reset to English": "Atur ulang ke bahasa Inggris", "Website language set to Indonesian.": "Bahasa situs diatur ke Bahasa Indonesia.", "Website language set to English.": "Bahasa situs diatur ke Bahasa Inggris.", "Website language reset to English.": "Bahasa situs dikembalikan ke Bahasa Inggris.", "Website language controls": "Pengaturan bahasa situs", "JALIN Home": "Beranda JALIN", "JALIN Emblem": "Lambang JALIN"
    };
    Object.assign(phrases, {
        "JALIN — Connecting Beyond Language": "JALIN — Menghubungkan Lintas Bahasa", "Developers — JALIN": "Pengembang — JALIN", "Dashboard — JALIN": "Dasbor — JALIN",
        "Expand sidebar": "Perluas bilah sisi", "Collapse sidebar": "Ciutkan bilah sisi", "Notifications": "Notifikasi", "Mark all as read": "Tandai semua telah dibaca", "My Profile": "Profil Saya",
        "Bridge sign language and spoken language, in real time.": "Jembatani bahasa isyarat dan bahasa lisan secara langsung.", "Sign-to-text and text-to-sign translation": "Penerjemahan isyarat ke teks dan teks ke isyarat", "Camera and typed input": "Input kamera dan teks", "Save phrases you use often": "Simpan frasa yang sering digunakan", "The translator will work for everyone — no account or login required. Signing in will only add extras like saved phrases.": "Penerjemah dapat digunakan semua orang tanpa akun. Masuk untuk menyimpan frasa dan fitur tambahan.",
        "Structured modules for sign and spoken languages.": "Modul terstruktur untuk bahasa isyarat dan bahasa lisan.", "Lesson paths by language and level": "Jalur pelajaran berdasarkan bahasa dan tingkat", "Practice sessions and quick quizzes": "Sesi latihan dan kuis singkat", "Progress saved to your profile": "Progres tersimpan di profil", "Language modules are the next area to build. Your Continue Learning card will link straight into them.": "Modul bahasa akan hadir berikutnya. Kartu Lanjutkan Belajar akan mengarahkanmu ke sana.",
        "Look up signs and see how they are made.": "Cari isyarat dan pelajari cara melakukannya.", "Search by word or topic": "Cari berdasarkan kata atau topik", "Clear demonstrations for each sign": "Peragaan yang jelas untuk setiap isyarat", "Favourites and recently viewed signs": "Isyarat favorit dan yang baru dilihat", "The dictionary is planned as a browsable, searchable library of signs.": "Kamus dirancang sebagai koleksi isyarat yang dapat ditelusuri dan dicari.",
        "Your journey": "Perjalananmu", "Everything you have learned and looked up, in one timeline.": "Semua yang telah kamu pelajari dan cari dalam satu linimasa.", "Completed lessons and practice sessions": "Pelajaran dan sesi latihan yang selesai", "Viewed dictionary entries": "Entri kamus yang dilihat", "Filter by date and language": "Filter berdasarkan tanggal dan bahasa",
        "Give the course a title of at least 3 characters.": "Judul kursus harus terdiri dari minimal 3 karakter.", "Create courses with their modules and lessons.": "Buat kursus beserta modul dan pelajarannya.", "Manage accounts, roles and access.": "Kelola akun, peran, dan akses.", "Create courses and manage learning content.": "Buat kursus dan kelola konten pembelajaran.", "Website management overview — courses, content, and activity": "Ringkasan pengelolaan situs — kursus dan konten.", "Manage users, roles, courses, and learning content across JALIN.": "Kelola pengguna, peran, kursus, dan konten pembelajaran JALIN.", "Complete platform administration — users, roles, courses, and system settings": "Kelola pengguna, peran, kursus, dan konten platform JALIN.",
        "Total Lessons": "Jumlah Pelajaran", "Courses needing publication review": "Kursus yang perlu ditinjau sebelum dipublikasikan", "Lessons across all courses": "Pelajaran di semua kursus", "Create New Course": "Buat Kursus Baru", "Add a new language module": "Tambahkan modul bahasa", "Manage Courses": "Kelola Kursus", "Edit and publish courses": "Edit dan publikasikan kursus", "Review Draft Courses": "Tinjau Kursus Draf", "drafts awaiting review": "draf menunggu ditinjau", "Recent Courses": "Kursus Terbaru", "No courses yet. Create the first one with \"New Course\".": "Belum ada kursus. Buat kursus pertama dengan \"Kursus Baru\".", "Could not load recent courses.": "Kursus terbaru tidak dapat dimuat.",
        "Start signing": "Mulai berisyarat", "Continue": "Lanjutkan", "Continue Learning": "Lanjutkan Belajar", "Your learning overview": "Ringkasan belajarmu", "Learning activity": "Aktivitas belajar", "Minutes": "Menit", "Lessons": "Pelajaran", "This week": "Minggu ini", "Last week": "Minggu lalu", "Today": "Hari ini", "Yesterday": "Kemarin", "No activity yet.": "Belum ada aktivitas.", "Recommended for you": "Rekomendasi untukmu", "View all": "Lihat semua", "Start learning": "Mulai belajar", "Browse courses": "Jelajahi kursus", "Course": "Kursus", "Courses": "Kursus", "Module": "Modul", "Modules": "Modul", "Lesson": "Pelajaran", "Complete lesson": "Selesaikan pelajaran", "Mark complete": "Tandai selesai", "Completed": "Selesai", "In progress": "Sedang berlangsung", "Not started": "Belum dimulai", "Loading your dashboard…": "Memuat dasbormu…", "We couldn't load your dashboard": "Dasbor tidak dapat dimuat", "Please check your connection and try again.": "Periksa koneksi lalu coba lagi.", "Translation in progress…": "Penerjemahan berlangsung…", "Translation complete.": "Penerjemahan selesai.", "Translation failed. Check your connection and try again.": "Penerjemahan gagal. Periksa koneksi lalu coba lagi.", "Enter text to translate.": "Masukkan teks untuk diterjemahkan.",
        "Website language set to Indonesian.": "Bahasa situs diatur ke Bahasa Indonesia.", "Website language set to English.": "Bahasa situs diatur ke Bahasa Inggris.", "Website language reset to English.": "Bahasa situs dikembalikan ke Bahasa Inggris.", "Translate site": "Terapkan bahasa", "Reset to English": "Atur ulang ke bahasa Inggris", "Apply language": "Terapkan bahasa", "Website language controls": "Pengaturan bahasa situs"
    });
    Object.assign(phrases, {
        "Apply Indonesian to the whole website": "Terapkan Bahasa Indonesia ke seluruh situs", "Apply English to the whole website": "Terapkan Bahasa Inggris ke seluruh situs", "Switch website language direction": "Ubah arah bahasa situs", "Open navigation": "Buka navigasi", "Close navigation": "Tutup navigasi", "Skip to main content": "Lewati ke konten utama", "Create your account": "Buat akunmu", "CONNECT": "TERHUBUNG", "SIGN": "ISYARAT", "SPEECH": "BICARA", "© 2026 JALIN": "© 2026 JALIN", "Back to JALIN": "Kembali ke JALIN", "A WORLD THAT CONNECTS": "DUNIA YANG TERHUBUNG", "Make room": "Beri ruang", "for every": "untuk setiap", "voice.": "suara.", "Learn, communicate, and discover new ways to understand one another.": "Belajar, berkomunikasi, dan temukan cara baru untuk saling memahami.", "Show": "Tampilkan", "Hide": "Sembunyikan", "Enter your password": "Masukkan kata sandi",
        "Superadmin Dashboard — JALIN": "Dasbor Superadmin — JALIN", "Admin Dashboard — JALIN": "Dasbor Admin — JALIN", "Translator — JALIN": "Penerjemah — JALIN", "Sign Dictionary — JALIN": "Kamus Bahasa Isyarat — JALIN", "Learn Languages — JALIN": "Belajar Bahasa — JALIN", "Activity History — JALIN": "Riwayat Aktivitas — JALIN", "My Profile — JALIN": "Profil Saya — JALIN", "Settings — JALIN": "Pengaturan — JALIN", "Manage Courses — JALIN": "Kelola Kursus — JALIN", "Log in — JALIN": "Masuk — JALIN", "← Back to JALIN": "← Kembali ke JALIN"
    });
    Object.assign(phrases, {
        "Your learning space": "Ruang belajarmu", "Welcome back,": "Selamat datang kembali,", "Ready to connect beyond language?": "Siap terhubung melampaui bahasa?", "Continue learning": "Lanjutkan belajar", "No course started yet": "Belum ada kursus yang dimulai", "Pick a course and complete your first lesson. Your progress will appear here.": "Pilih kursus dan selesaikan pelajaran pertamamu. Progresmu akan muncul di sini.", "Browse courses": "Jelajahi kursus", "completed": "selesai", "current lesson": "pelajaran saat ini", "not started": "belum dimulai", "Course completed": "Kursus selesai", "Review lesson": "Tinjau pelajaran", "Continue lesson": "Lanjutkan pelajaran", "View module": "Lihat modul", "Also learning": "Juga dipelajari", "Quick access": "Akses cepat", "Open Sign Translator": "Buka Penerjemah Bahasa Isyarat", "Open to all": "Terbuka untuk semua", "No account needed": "Tidak perlu akun", "Explore Sign Dictionary": "Jelajahi Kamus Bahasa Isyarat", "Browse signs by topic": "Jelajahi isyarat berdasarkan topik", "Pick up where you left off": "Lanjutkan dari bagian terakhir", "You haven't started a course yet.": "Kamu belum memulai kursus.", "Learning overview": "Ringkasan belajar", "Overall learning progress": "Progres belajar keseluruhan", "Overall progress": "Progres keseluruhan", "of all lessons": "dari semua pelajaran", "Completed lessons": "Pelajaran selesai", "Learning time": "Waktu belajar", "Courses completed": "Kursus selesai", "available": "tersedia", "started": "dimulai", "Week": "Minggu", "Month": "Bulan", "Goal": "Target", "in the last 7 days": "dalam 7 hari terakhir", "in the last 4 weeks": "dalam 4 minggu terakhir", "daily goal": "target harian", "Enrollments": "Pendaftaran", "Across all learners": "Untuk semua peserta belajar", "active learners this week": "peserta aktif minggu ini", "Recent platform activity": "Aktivitas platform terbaru", "No learner activity yet.": "Belum ada aktivitas belajar.", "Recent activity": "Aktivitas terbaru", "No activity yet. Start a lesson and it will show up here.": "Belum ada aktivitas. Mulai pelajaran dan aktivitasmu akan muncul di sini.", "View all": "Lihat semua", "Recommended for you": "Rekomendasi untukmu", "New suggestions appear here once courses are available.": "Rekomendasi baru akan muncul saat kursus tersedia.", "You're all caught up.": "Semua sudah diperiksa.", "Signing ": "Memberi isyarat ", "Stop": "Berhenti", "Play signing": "Putar isyarat", "Finished.": "Selesai.", "Stopped.": "Dihentikan.", "Translating…": "Menerjemahkan…", "Copy translation": "Salin terjemahan", "Translation copied.": "Terjemahan disalin."
    });
    Object.assign(phrases, {
        "Welcome to JALIN": "Selamat datang di JALIN",
        "Your account is ready. Pick a course and start with a short lesson.": "Akunmu siap. Pilih kursus dan mulai dengan pelajaran singkat.",
        "Your email is verified. Pick a language module and start with a short lesson.": "Emailmu telah terverifikasi. Pilih modul bahasa dan mulai dengan pelajaran singkat."
    });
    // Dynamic dashboard fragments often contain numbers or markup between English words
    // (for example, “3 published · 2 drafts”). Translate known phrases inside those nodes too.
    Object.assign(phrases, {
        "this week": "minggu ini", "Superadmins:": "Superadmin:", "Full edit and delete access": "Akses penuh untuk mengedit dan menghapus",
        "Edit, publish, delete any course": "Edit, publikasikan, atau hapus kursus apa pun", "Review All Drafts": "Tinjau Semua Draf",
        "Change User Roles": "Ubah Peran Pengguna", "Promote to admin/superadmin": "Naikkan peran menjadi admin/superadmin",
        "Review Draft Courses": "Tinjau Kursus Draf", "drafts awaiting review": "draf menunggu ditinjau", "0 drafts": "0 draf",
        "Lessons across all courses": "Pelajaran di semua kursus", "Courses needing publication review": "Kursus yang perlu ditinjau sebelum dipublikasikan",
        "Create Admin": "Buat Akun Admin", "Add new admin accounts": "Tambahkan akun admin", "Create Course": "Buat Kursus",
        "Manage All Courses": "Kelola Semua Kursus", "Manage User Roles": "Kelola Peran Pengguna", "Assign platform roles": "Tetapkan peran platform",
        "Manage Users": "Kelola Pengguna", "View and suspend accounts": "Lihat dan tangguhkan akun", "Add a new language module": "Tambahkan modul bahasa baru",
        "Courses awaiting review": "Kursus menunggu peninjauan", "published": "dipublikasikan", "drafts": "draf", "draft": "draf",
        "member since": "bergabung sejak",
        "No main language yet": "Bahasa utama belum dipilih", " min a day": " menit per hari", "Profile overview": "Ringkasan profil",
        "Personal information": "Informasi pribadi", "Display name": "Nama tampilan", "Email address": "Alamat email", "Profile picture": "Foto profil",
        "Account created": "Akun dibuat", "Customize avatar": "Atur avatar", "Edit profile": "Edit profil", "Save name": "Simpan nama",
        "Change email address": "Ubah alamat email", "New email address": "Alamat email baru", "Save email": "Simpan email",
        "Your email address will update as soon as you save it.": "Alamat email akan langsung diperbarui setelah disimpan.", "Email address updated.": "Alamat email diperbarui.",
        "Bio": "Biodata", "Write": "Tulis", "Preview": "Pratinjau", "Write a short bio here…": "Tulis biodata singkat di sini…", "lines:": "baris:", "words:": "kata:",
        "Save bio": "Simpan biodata", "Nothing to preview yet.": "Belum ada yang dapat dipratinjau.", "Changes discarded.": "Perubahan dibatalkan.",
        "Settings are unavailable": "Pengaturan tidak tersedia", "Set your learning, accessibility, notification and sign-in preferences.": "Atur preferensi belajar, aksesibilitas, notifikasi, dan masuk.",
        "Learning preferences": "Preferensi belajar", "Main language": "Bahasa utama", "Not set": "Belum diatur", "Daily learning goal": "Target belajar harian",
        "minutes a day": "menit per hari", "Preferred learning method": "Metode belajar pilihan", "Visual": "Visual", "Interactive": "Interaktif",
        "Reading and writing": "Membaca dan menulis", "Listening": "Mendengarkan", "Mixed": "Campuran", "Also interested in": "Juga diminati",
        "No other courses are available yet.": "Belum ada kursus lain yang tersedia.", "Accessibility": "Aksesibilitas", "Text size": "Ukuran teks",
        "Normal": "Normal", "Large": "Besar", "Motion": "Gerakan", "Follow system": "Ikuti sistem", "Reduce motion": "Kurangi gerakan",
        "Captions": "Teks takarir", "Always on": "Selalu aktif", "When audio plays": "Saat audio diputar", "Off": "Nonaktif",
        "Use visual notifications": "Gunakan notifikasi visual", "Preferred ways to communicate": "Cara komunikasi pilihan",
        "Sign language": "Bahasa isyarat", "Written text": "Teks tertulis", "Spoken words": "Bahasa lisan", "Pictures and symbols": "Gambar dan simbol",
        "Notify me about new lessons": "Beri tahu saya tentang pelajaran baru", "Send a daily learning reminder": "Kirim pengingat belajar harian",
        "Save preferences": "Simpan preferensi", "Password and sign-in": "Kata sandi dan masuk", "Current password": "Kata sandi saat ini",
        "Confirm new password": "Konfirmasi kata sandi baru", "Change password": "Ubah kata sandi", "Preferences saved.": "Preferensi disimpan.",
        "Could not save preferences.": "Preferensi tidak dapat disimpan.", "Fill in all password fields.": "Lengkapi semua kolom kata sandi.",
        "New passwords do not match.": "Kata sandi baru tidak sama.", "Password must be at least 8 characters.": "Kata sandi harus minimal 8 karakter.",
        "Password changed.": "Kata sandi berhasil diubah.", "Could not change password.": "Kata sandi tidak dapat diubah.",
        "Your learning timeline": "Linimasa belajarmu", "Show:": "Tampilkan:", "Last:": "Jumlah:", "All Types": "Semua jenis",
        "Lessons": "Pelajaran", "Modules": "Modul", "Courses": "Kursus", "Last 5": "5 terakhir", "Last 15": "15 terakhir",
        "Last 30": "30 terakhir", "Recent Activity": "Aktivitas Terbaru", "No activity yet. Start a lesson and it will show up here.": "Belum ada aktivitas. Mulai pelajaran untuk melihatnya di sini.",
        "Could not load activity history": "Riwayat aktivitas tidak dapat dimuat", "You don’t have access to": "Kamu tidak memiliki akses ke",
        "Your role doesn’t include this. If you think that’s a mistake, ask a superadmin.": "Peranmu tidak mencakup akses ini. Jika ini keliru, hubungi superadmin.",
        "Back to dashboard": "Kembali ke dasbor", "No courses yet.": "Belum ada kursus.", "New course": "Kursus baru", "Create the first one with": "Buat kursus pertama dengan",
        "Course title": "Judul kursus", "Short name": "Nama singkat", "Language type": "Jenis bahasa", "Spoken language": "Bahasa lisan", "Level": "Tingkat",
        "Beginner": "Pemula", "Intermediate": "Menengah", "Advanced": "Lanjutan", "Publish this course": "Publikasikan kursus ini",
        "Learners only see published courses. Drafts are visible to admins.": "Peserta hanya melihat kursus yang dipublikasikan. Draf terlihat oleh admin.",
        "Heads up:": "Perhatian:", "after you save, only a superadmin can change this course. Check everything first.": "setelah disimpan, hanya superadmin yang dapat mengubah kursus ini. Periksa kembali sebelum menyimpan.",
        "Add module": "Tambah modul", "Add lesson": "Tambah pelajaran", "Remove lesson": "Hapus pelajaran", "Remove module": "Hapus modul",
        "Move up": "Pindahkan ke atas", "Move down": "Pindahkan ke bawah", "Lesson content": "Isi pelajaran", "Summary": "Ringkasan",
        "Yes, delete": "Ya, hapus", "Delete this course and all learner progress in it?": "Hapus kursus ini beserta semua progres peserta?",
        "Search users": "Cari pengguna", "Search name or email": "Cari nama atau email", "Add admin": "Tambah admin", "Add an admin account": "Tambah akun admin",
        "Creates an active account with the Admin role. Admins can create courses but cannot edit or delete them, and cannot manage users. Share the password with them securely.": "Membuat akun aktif dengan peran Admin. Admin dapat membuat kursus, tetapi tidak dapat mengedit atau menghapusnya maupun mengelola pengguna. Bagikan kata sandi dengan aman.",
        "Joined": "Bergabung", "Last login": "Terakhir masuk", "Courses": "Kursus", "Lessons": "Pelajaran", "Previous": "Sebelumnya", "Next": "Berikutnya",
        "No users match.": "Tidak ada pengguna yang cocok.", "Suspend": "Tangguhkan", "Reactivate": "Aktifkan kembali", "You": "Kamu",
        "Account suspended.": "Akun ditangguhkan.", "Account reactivated.": "Akun diaktifkan kembali.", "Could not load platform stats": "Statistik platform tidak dapat dimuat",
        "No platform activity yet.": "Belum ada aktivitas platform.", "No learner activity yet.": "Belum ada aktivitas peserta.", "Nothing has been published yet.": "Belum ada yang dipublikasikan.",
        "Create the first one with \"New Course\".": "Buat yang pertama dengan \"Kursus Baru\".", "View": "Lihat", "Edit": "Edit", "Save changes": "Simpan perubahan",
        "Create course": "Buat kursus", "Save course": "Simpan kursus", "Course saved.": "Kursus disimpan.", "Course created.": "Kursus dibuat.",
        "Course deleted.": "Kursus dihapus.", "Saving…": "Menyimpan…", "Delete": "Hapus", "No courses yet. Create the first one with \"New Course\".": "Belum ada kursus. Buat kursus pertama dengan \"Kursus Baru\"."
    });
    Object.assign(phrases, {
        "Connecting Beyond Language": "Menghubungkan Lintas Bahasa", "Connecting beyond language": "Menghubungkan lintas bahasa",
        "Platform overview": "Ringkasan platform", "Platform Management": "Pengelolaan Platform", "Management": "Pengelolaan",
        "Superadmins": "Superadmin", "this week": "minggu ini", "published ·": "dipublikasikan ·", "drafts ·": "draf ·",
        "Full platform administration": "Administrasi penuh platform", "Website management overview": "Ringkasan pengelolaan situs",
        "Manage users, roles, courses, and learning content across JALIN.": "Kelola pengguna, peran, kursus, dan konten pembelajaran JALIN.",
        "Member since": "Bergabung sejak", "Customize your avatar": "Atur avatar", "Your photo, your name and the way you like to learn.": "Foto, nama, dan preferensi belajarmu.",
        "Manage your personal details, profile photo and email address.": "Kelola informasi pribadi, foto profil, dan alamat email.",
        "Manage your account and preferences.": "Kelola akun dan preferensimu.", "Everything you have learned and looked up, in one timeline.": "Semua yang telah kamu pelajari dan cari dalam satu linimasa.",
        "Your learning timeline": "Linimasa belajarmu", "Show:": "Tampilkan:", "Last:": "Jumlah:", "All Types": "Semua jenis",
        "Last 5": "5 terakhir", "Last 15": "15 terakhir", "Last 30": "30 terakhir", "Recent Activity": "Aktivitas Terbaru",
        "Text to sign": "Teks ke isyarat", "Sign to text": "Isyarat ke teks", "Type a word or short phrase": "Ketik kata atau frasa singkat",
        "Type English or Indonesian text": "Ketik teks bahasa Inggris atau Indonesia", "Detect language": "Deteksi bahasa", "From": "Dari", "To": "Ke",
        "Your phrase appears here, one letter at a time.": "Frasamu akan muncul di sini, satu huruf setiap kali.",
        "Save phrase": "Simpan frasa", "Saved phrases": "Frasa tersimpan", "Camera preview": "Pratinjau kamera",
        "Camera unavailable": "Kamera tidak tersedia", "Start camera": "Mulai kamera", "Stop camera": "Hentikan kamera",
        "Dictionary": "Kamus", "Search signs": "Cari isyarat", "Search by word or topic": "Cari berdasarkan kata atau topik",
        "No signs found.": "Isyarat tidak ditemukan.", "Filter by date and language": "Filter berdasarkan tanggal dan bahasa",
        "Password and sign-in options are in": "Pengaturan kata sandi dan masuk ada di", "Shown on your dashboard and in the profile menu. 2 to 40 characters.": "Ditampilkan di dasbor dan menu profil. Panjangnya 2 sampai 40 karakter.",
        "Save preferences": "Simpan preferensi", "Saving preferences…": "Menyimpan preferensi…", "Your preferences have been saved.": "Preferensimu telah disimpan.",
        "Profile updated successfully.": "Profil berhasil diperbarui.", "Avatar updated.": "Avatar diperbarui.", "Bio saved.": "Biodata disimpan.", "Bio removed.": "Biodata dihapus.",
        "This course is a draft, so progress is not recorded.": "Kursus ini masih berupa draf, jadi progres tidak dicatat.",
        "Your role can create and view courses. Editing and deleting existing courses is limited to superadmins.": "Peranmu dapat membuat dan melihat kursus. Hanya superadmin yang dapat mengedit atau menghapus kursus yang sudah ada.",
        "Learners only see published courses. Drafts are visible to admins.": "Peserta hanya melihat kursus yang dipublikasikan. Draf terlihat oleh admin.",
        "You can’t change your own role": "Kamu tidak dapat mengubah peranmu sendiri", "Role for": "Peran untuk", "Suspend ": "Tangguhkan ",
        "They will be signed out immediately and cannot log in.": "Akun akan langsung keluar dan tidak dapat masuk kembali.", "Give the course a title of at least 3 characters.": "Judul kursus harus terdiri dari minimal 3 karakter.",
        "Your role is not allowed to do that.": "Peranmu tidak diizinkan melakukan tindakan itu.", "Add new admin accounts": "Tambahkan akun admin baru",
        "Course title": "Judul kursus", "Short name": "Nama singkat", "Description": "Deskripsi", "Language type": "Jenis bahasa", "Spoken language": "Bahasa lisan",
        "Publish this course": "Publikasikan kursus ini", "Learners only see published courses.": "Peserta hanya melihat kursus yang dipublikasikan.",
        "Module title": "Judul modul", "Lesson title": "Judul pelajaran", "Minutes": "Menit", "Remove lesson": "Hapus pelajaran", "Remove module": "Hapus modul",
        "Move up": "Pindahkan ke atas", "Move down": "Pindahkan ke bawah", "Add module": "Tambah modul", "Add lesson": "Tambah pelajaran",
        "Tuesday": "Selasa", "Wednesday": "Rabu", "Thursday": "Kamis", "Friday": "Jumat", "Saturday": "Sabtu", "Sunday": "Minggu", "Monday": "Senin",
        "Tue": "Sel", "Wed": "Rab", "Thu": "Kam", "Fri": "Jum", "Sat": "Sab", "Sun": "Min", "Mon": "Sen",
        "January": "Januari", "February": "Februari", "March": "Maret", "April": "April", "May": "Mei", "June": "Juni", "July": "Juli", "August": "Agustus", "September": "September", "October": "Oktober", "November": "November", "December": "Desember",
        "Jan": "Jan", "Feb": "Feb", "Mar": "Mar", "Apr": "Apr", "Jun": "Jun", "Jul": "Jul", "Aug": "Agu", "Sep": "Sep", "Oct": "Okt", "Nov": "Nov", "Dec": "Des"
    });
    Object.assign(phrases, {
        "Save": "Simpan", "Submit": "Kirim", "Create": "Buat", "Add": "Tambah", "Remove": "Hapus", "Back": "Kembali",
        "Details": "Detail", "Content": "Konten", "Title": "Judul", "Summary": "Ringkasan", "Description": "Deskripsi",
        "Type": "Jenis", "Date": "Tanggal", "Time": "Waktu", "Email": "Email", "Name": "Nama", "Role": "Peran",
        "Status": "Status", "Actions": "Aksi", "User": "Pengguna", "Users": "Pengguna", "Admin": "Admin", "Active": "Aktif", "Suspended": "Ditangguhkan",
        "Published": "Dipublikasikan", "Draft": "Draf", "All": "Semua", "Search": "Cari", "Filter": "Filter",
        "Optional": "Opsional", "Required": "Wajib", "Unknown": "Tidak diketahui", "You": "Kamu", "Settings": "Pengaturan",
        "Profile": "Profil", "History": "Riwayat", "Overview": "Ringkasan", "Course": "Kursus", "Courses": "Kursus",
        "Module": "Modul", "Modules": "Modul", "Lesson": "Pelajaran", "Lessons": "Pelajaran", "User Management": "Pengelolaan Pengguna",
        "Course Management": "Pengelolaan Kursus", "Platform Overview": "Ringkasan Platform", "Activity History": "Riwayat Aktivitas",
        "Date joined": "Tanggal bergabung", "Never": "Belum pernah", "Page": "Halaman", "of": "dari", "Previous": "Sebelumnya", "Next": "Berikutnya",
        "Try again": "Coba lagi", "Loading…": "Memuat…", "Please wait…": "Mohon tunggu…", "No results": "Tidak ada hasil",
        "No results found.": "Tidak ada hasil.", "Nothing to show yet.": "Belum ada yang dapat ditampilkan.", "No data available.": "Data tidak tersedia.",
        "Are you sure?": "Apakah kamu yakin?", "Are you sure you want to delete this?": "Yakin ingin menghapus ini?", "Yes": "Ya", "No": "Tidak",
        "BISINDO Alphabet": "Alfabet BISINDO", "Select a letter to view its entry in the Indonesian sign language dictionary.": "Pilih huruf untuk melihat entri tersebut di kamus bahasa isyarat Indonesia.",
        "Choose a letter": "Pilih huruf", "BISINDO (Bahasa Isyarat Indonesia) is distinct from other sign languages. No verified demonstration assets are available in this installation.": "BISINDO (Bahasa Isyarat Indonesia) berbeda dari bahasa isyarat lainnya. Belum ada aset demonstrasi terverifikasi yang tersedia pada instalasi ini.",
        "Select a letter to view its reference state.": "Pilih huruf untuk melihat informasi acuannya.", "Verified BISINDO sign image or animation is not available.": "Gambar atau animasi isyarat BISINDO terverifikasi belum tersedia.",
        "No verified gesture description is available.": "Deskripsi gerakan terverifikasi belum tersedia.", "The reference could not be loaded; no gesture is shown.": "Informasi acuan tidak dapat dimuat; gerakan tidak ditampilkan.",
        "No verified BISINDO demonstration asset or description is available for this letter.": "Aset demonstrasi atau deskripsi BISINDO terverifikasi untuk huruf ini belum tersedia.",
        "Loading BISINDO alphabet reference?": "Memuat referensi alfabet BISINDO…", "Available Courses": "Kursus yang Tersedia",
        "days": "hari", "min": "menit", "min total": "menit total", "lessons this streak": "pelajaran beruntun ini", "Enrolled": "Terdaftar", "Enrolling...": "Mendaftar…", "Enrolled successfully!": "Berhasil mendaftar!"
    });
    Object.assign(phrases, {
        "Pick a module and continue where you stopped.": "Pilih modul dan lanjutkan dari bagian terakhir.",
        "No courses yet": "Belum ada kursus", "Nothing has been published yet. Create the first course to get learners started.": "Belum ada kursus yang dipublikasikan. Buat kursus pertama agar peserta dapat mulai belajar.",
        "Courses will appear here as soon as they are published. Check back soon.": "Kursus akan muncul di sini setelah dipublikasikan. Silakan periksa kembali nanti.",
        "Manage courses": "Kelola kursus", "Modules": "Modul", "No lessons yet": "Belum ada pelajaran",
        "Completed": "Selesai", "Up next": "Berikutnya", "Not started": "Belum dimulai", "No lessons in this module yet.": "Belum ada pelajaran dalam modul ini.",
        "This course has no lessons yet.": "Kursus ini belum memiliki pelajaran.", "Sign language": "Bahasa isyarat", "Spoken language": "Bahasa lisan",
        "in total": "secara keseluruhan", "Course completed.": "Kursus selesai.", "Well done!": "Bagus sekali!",
        "Start course": "Mulai kursus", "Review course": "Tinjau kursus", "Continue lesson": "Lanjutkan pelajaran",
        "Lesson not found": "Pelajaran tidak ditemukan", "It may have been removed.": "Pelajaran ini mungkin sudah dihapus.", "Back to courses": "Kembali ke kursus",
        "Previous": "Sebelumnya", "Lesson completed": "Pelajaran selesai", "Mark lesson complete": "Tandai pelajaran selesai",
        "Next lesson": "Pelajaran berikutnya", "About": "Sekitar", "This lesson has no written content yet.": "Pelajaran ini belum memiliki konten tertulis.",
        "Lesson completed.": "Pelajaran selesai.", "Module completed!": "Modul selesai!", "Course completed. Well done!": "Kursus selesai. Bagus sekali!",
        "This course is a draft, so progress is not recorded.": "Kursus ini masih berupa draf, jadi progres tidak dicatat.",
    });
    // Explicit full-phrase translations for the dashboard translator. These avoid mixed-language
    // output when the generic word matcher only recognizes parts of a sentence.
    Object.assign(phrases, {
        "Bridge sign language and spoken language. No account needed.": "Jembatani bahasa isyarat dan bahasa lisan. Tidak perlu akun.",
        "Hello, nice to meet you": "Halo, senang bertemu denganmu",
        "Typed in translator": "Diketik di penerjemah", "Searched in translator": "Dicari di penerjemah",
        "Played in translator": "Diputar di penerjemah", "Saved in translator": "Disimpan di penerjemah",
        "Search saved phrases": "Cari frasa tersimpan", "Search phrases": "Cari frasa", "No saved phrases match.": "Tidak ada frasa tersimpan yang cocok.",
        "Play signing to fingerspell your text one letter at a time.": "Putar isyarat untuk mengeja teksmu huruf demi huruf.",
        "Loading signing avatar…": "Memuat avatar bahasa isyarat…", "The signing avatar could not be loaded.": "Avatar bahasa isyarat tidak dapat dimuat.",
        "Camera translation connects when the translator service is ready.": "Penerjemahan kamera tersedia setelah layanan penerjemah siap.",
        "Translate": "Terjemahkan", "English ↔ Indonesian": "Inggris ↔ Indonesia",
        "Text to translate": "Teks yang akan diterjemahkan", "English": "Bahasa Inggris", "Indonesian": "Bahasa Indonesia",
        "Swap": "Tukar", "Translation": "Terjemahan", "Your translation will appear here.": "Hasil terjemahan akan muncul di sini.",
        "Letter-by-letter preview. Full-phrase signing connects once the translator service is ready.": "Pratinjau huruf demi huruf. Isyarat untuk frasa lengkap akan tersedia setelah layanan penerjemah siap.",
        "Nothing saved yet. Type a phrase and choose Save phrase.": "Belum ada frasa tersimpan. Ketik frasa lalu pilih Simpan frasa.",
        "Saved phrases are stored in your account.": "Frasa tersimpan ada di akunmu.",
        "Detected language:": "Bahasa terdeteksi:", "Clipboard access is unavailable in this browser.": "Fitur papan klip tidak tersedia di browser ini."
    });

    const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const makeMatchers = (dictionary) => Object.entries(dictionary)
        .filter(([source, target]) => source.trim() && target && source.trim() !== target)
        .sort((a, b) => b[0].trim().length - a[0].trim().length)
        .map(([source, target]) => {
            const pattern = escapeRegExp(source.trim()).replace(/\s+/g, "\\s+");
            return [new RegExp(`(^|[^\\p{L}\\p{N}])(${pattern})(?=$|[^\\p{L}\\p{N}])`, "giu"), target];
        });
    const idMatchers = makeMatchers(phrases);
    const originals = new WeakMap();
    const rendered = new WeakMap();
    const originalAttrs = new WeakMap();
    let current = "en";
    let busy = false;
    const normalize = (s) => s.replace(/\s+/g, " ").trim();
    function translateMixed(text, matchers) {
        let out = text;
        for (const [re, target] of matchers) {
            out = out.replace(re, (_match, before, matched) => {
                const replacement = matched === matched.toLowerCase() ? target[0].toLowerCase() + target.slice(1) : target;
                return before + replacement;
            });
        }
        return out;
    }

    function rememberText(node) {
        const last = rendered.get(node);
        if (!originals.has(node) || (last !== undefined && node.nodeValue !== last)) originals.set(node, node.nodeValue);
        return originals.get(node);
    }
    function translateNode(node) {
        const parent = node.parentElement;
        if (!parent || parent.closest("script,style,svg,textarea,[contenteditable='true'],[data-no-translate]")) return;
        const original = rememberText(node);
        if (current === "en") {
            if (node.nodeValue !== original) node.nodeValue = original;
            rendered.set(node, node.nodeValue);
            return;
        }
        const key = normalize(original);
        let translated = phrases[key];
        if (translated === undefined) {
            let match = key.match(/^(\d+)-day learning streak$/);
            if (match) translated = match[1] + " hari beruntun belajar";
            match = key.match(/^Lesson (\d+) of (\d+)$/);
            if (match) translated = "Pelajaran " + match[1] + " dari " + match[2];
            match = key.match(/^About (.+) min left in this lesson$/);
            if (match) translated = "Sisa sekitar " + match[1] + " menit pada pelajaran ini";
            match = key.match(/^(\d+) lessons completed across all learners$/);
            if (match) translated = match[1] + " pelajaran diselesaikan oleh semua peserta";
            match = key.match(/^(\d+) min a day$/);
            if (match) translated = match[1] + " menit per hari";
            match = key.match(/^Letter ([A-Z])$/);
            if (match) translated = "Huruf " + match[1];
            match = key.match(/^Detected letter: ([A-Z]) \((\d+)%\)$/);
            if (match) translated = "Huruf terdeteksi: " + match[1] + " (" + match[2] + "%)";
            match = key.match(/^BISINDO alphabet entry for ([A-Z])\.\s*(.*)$/);
            if (match) {
                const detail = match[2] ? translateMixed(match[2], idMatchers) : "";
                translated = "Entri alfabet BISINDO untuk huruf " + match[1] + (detail ? ". " + detail : ".");
            }
        }
        if (translated === undefined) translated = translateMixed(key, idMatchers);
        if (translated !== undefined && translated !== key) {
            const leading = original.match(/^\s*/)?.[0] || "";
            const trailing = original.match(/\s*$/)?.[0] || "";
            const next = leading + translated + trailing;
            if (node.nodeValue !== next) node.nodeValue = next;
        }
        rendered.set(node, node.nodeValue);
    }
    function translateAttributes(el) {
        ["placeholder", "aria-label", "title", "alt"].forEach((attr) => {
            if (!el.hasAttribute(attr)) return;
            let attrs = originalAttrs.get(el);
            if (!attrs) { attrs = {}; originalAttrs.set(el, attrs); }
            if (!(attr in attrs)) attrs[attr] = el.getAttribute(attr);
            const value = attrs[attr], key = normalize(value);
            if (current === "en") { if (el.getAttribute(attr) !== value) el.setAttribute(attr, value); return; }
            let translated = phrases[key];
            if (translated === undefined) translated = translateMixed(key, idMatchers);
            if (translated !== undefined) el.setAttribute(attr, translated);
        });
    }
    function walk(root) {
        if (!root) return;
        busy = true;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) translateNode(node);
        if (root.nodeType === Node.ELEMENT_NODE) translateAttributes(root);
        root.querySelectorAll?.("*").forEach(translateAttributes);
        busy = false;
    }
    function paintControls() {
        document.documentElement.lang = current;
        document.querySelectorAll("[data-site-language]").forEach((button) => {
            const active = button.dataset.siteLanguage === current;
            button.setAttribute("aria-pressed", String(active));
            button.classList.toggle("is-active", active);
        });
    }
    function setLanguage(language) {
        current = language === "id" ? "id" : "en";
        try { localStorage.setItem("jalinLanguage", current); } catch (_) {}
        walk(document.body);
        paintControls();
        document.dispatchEvent(new CustomEvent("jalin:language-changed", { detail: { language: current } }));
    }
    function addControls() {
        const switchHTML = `<div class="site-language-toggle" role="group" aria-label="Website language"><button type="button" data-site-language="en">EN</button><button type="button" data-site-language="id">ID</button></div>`;
        document.querySelectorAll(".navbar-links").forEach((nav) => {
            if (!nav.querySelector(".site-language-toggle")) {
                const wrap = document.createElement("span"); wrap.innerHTML = switchHTML;
                const login = nav.querySelector('a[href="#login"]'); nav.insertBefore(wrap.firstElementChild, login || null);
            }
        });
        document.querySelectorAll(".mobile-nav").forEach((nav) => {
            if (!nav.querySelector(".site-language-toggle")) nav.insertAdjacentHTML("beforeend", switchHTML);
        });
        if (document.body.classList.contains("auth-page") && !document.body.querySelector(".auth-language-toggle")) {
            const host = document.createElement("div"); host.innerHTML = switchHTML;
            host.firstElementChild.classList.add("auth-language-toggle");
            document.body.insertBefore(host.firstElementChild, document.body.firstChild);
        }
        const sidebarFoot = document.querySelector(".sb-foot");
        if (sidebarFoot && !sidebarFoot.querySelector(".site-language-toggle")) {
            const host = document.createElement("div"); host.innerHTML = switchHTML;
            sidebarFoot.insertBefore(host.firstElementChild, sidebarFoot.firstChild);
        }
    }

    try { current = localStorage.getItem("jalinLanguage") === "id" ? "id" : "en"; } catch (_) {}
    document.addEventListener("click", (event) => {
        const button = event.target.closest("[data-site-language]");
        if (button) setLanguage(button.dataset.siteLanguage);
    });
    addControls();
    walk(document.body);
    const titleNode = document.head.querySelector("title");
    if (titleNode) walk(titleNode);
    paintControls();
    new MutationObserver((records) => {
        if (busy) return;
        records.forEach((record) => {
            record.addedNodes.forEach((node) => {
                if (node.nodeType === Node.TEXT_NODE) translateNode(node);
                else if (node.nodeType === Node.ELEMENT_NODE) walk(node);
            });
        });
    }).observe(document.body, { childList: true, characterData: true, subtree: true });
    if (titleNode) new MutationObserver(() => walk(titleNode)).observe(titleNode, { childList: true, characterData: true, subtree: true });

    window.JalinLanguage = { set: setLanguage, get: () => current };
})();
