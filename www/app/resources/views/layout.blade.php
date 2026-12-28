@php
    /** @var array $boot */
    $isCreator = $u && in_array($u['role'], ['community', 'admin'], true);
    $isAuth = in_array($page, ['login', 'register'], true);
    $navActive = fn (string $p) => ($boot['path'] === $p || ($p !== '/' && str_starts_with($boot['path'], $p))) ? ' aria-current="page"' : '';
@endphp
<!doctype html>
<html lang="id" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{{ $title }} · Narasa</title>
<meta name="description" content="Narasa: resep masakan Nusantara dari para kreator, lengkap dengan menu harian, checklist bahan, dan panduan memasak langkah demi langkah.">
<script>
(function () {
  try {
    var t = localStorage.getItem('narasa-theme');
    if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) {}
})();
</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="{{ asset('assets/css/app.css') }}?v=4">
<script>window.NARASA = {!! json_encode($boot, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) !!};</script>
<script type="module" src="{{ asset('assets/js/app.js') }}"></script>
</head>
<body class="{!! $isAuth ? 'is-auth' : ($isAdmin ? 'is-admin' : 'is-site') !!}">
<a class="skip-link" href="#main">Lewati ke konten</a>
@if ($isAuth)
<main id="main" class="auth-page" data-page="{{ $page }}" tabindex="-1">
  <div class="state state--loading" role="status"><span class="spinner" aria-hidden="true"></span> Memuat…</div>
</main>
@else
<div class="shell{!! $isAdmin ? ' shell--admin' : '' !!}">

  <aside class="rail" aria-label="Menu utama">
    <a class="wordmark" href="{{ url('/') }}" aria-label="Narasa, ke beranda">nara<span>s</span>a</a>
    @if ($isAdmin)
    <nav class="rail__nav">
      <a href="{{ url('/admin') }}"{!! $boot['path'] === '/admin' ? ' aria-current="page"' : '' !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 8h6V4h-6z"/></svg><span>Dashboard</span></a>
      <a href="{{ url('/admin/verifikasi') }}"{!! $navActive('/admin/verifikasi') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 12l2 2 4-4M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/></svg><span>Verifikasi resep</span></a>
      <a href="{{ url('/admin/resep') }}"{!! $navActive('/admin/resep') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6"/></svg><span>Kelola resep</span></a>
      <a href="{{ url('/admin/kreator') }}"{!! $navActive('/admin/kreator') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M15 19a6 6 0 0 0-12 0M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6"/></svg><span>Pengajuan kreator</span></a>
      <a href="{{ url('/admin/pengguna') }}"{!! $navActive('/admin/pengguna') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M17 20a5 5 0 0 0-10 0M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM21 20a4 4 0 0 0-3-3.9M18 4.1a4 4 0 0 1 0 7.8"/></svg><span>Pengguna</span></a>
      <a href="{{ url('/admin/komentar') }}"{!! $navActive('/admin/komentar') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><span>Komentar dan rating</span></a>
      <a href="{{ url('/admin/laporan') }}"{!! $navActive('/admin/laporan') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 21V4h11l-1 4 4 0-2 5H5"/></svg><span>Laporan</span></a>
      <a href="{{ url('/admin/kategori') }}"{!! $navActive('/admin/kategori') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/></svg><span>Kategori</span></a>
      <a href="{{ url('/admin/provinsi') }}"{!! $navActive('/admin/provinsi') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/></svg><span>Provinsi</span></a>
      <a href="{{ url('/') }}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg><span>Lihat situs</span></a>
    </nav>
    @else
    <nav class="rail__nav">
      <a href="{{ url('/') }}"{!! $boot['path'] === '/' ? ' aria-current="page"' : '' !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg><span>Beranda</span></a>
      <a href="{{ url('/resep') }}"{!! $navActive('/resep') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><span>Resep</span></a>
      @if ($u)
      <a href="{{ url('/menu') }}"{!! $navActive('/menu') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg><span>Harian</span></a>
      <a href="{{ url('/u/' . $u['username']) }}"{!! $navActive('/u/') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M19 21a7 7 0 0 0-14 0M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/></svg><span>Profil</span></a>
      <a href="{{ url('/member') }}"{!! $navActive('/member') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M17 20a5 5 0 0 0-10 0M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM21 20a4 4 0 0 0-3-3.9M18 4.1a4 4 0 0 1 0 7.8"/></svg><span>Member</span></a>
      @if ($isCreator)
      <a href="{{ url('/kreator/resep') }}"{!! $navActive('/kreator') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6"/></svg><span>Resep saya</span></a>
      @endif
      <a href="{{ url('/pengaturan') }}"{!! $navActive('/pengaturan') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg><span>Pengaturan</span></a>
      @if ($u['role'] === 'admin')
      <a href="{{ url('/admin') }}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 8h6V4h-6z"/></svg><span>Panel admin</span></a>
      @endif
      @endif
    </nav>
    @endif
    <div class="rail__foot">
      <button type="button" class="rail__logout rail__theme" data-action="theme"><svg class="i-sun" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="i-moon" aria-hidden="true" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg><span>Ganti tema</span></button>
      @if ($isCreator && !$isAdmin)<a class="btn btn--primary btn--block rail__cta" href="{{ url('/kreator/resep/baru') }}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg><span>Tulis resep</span></a>@endif
      @if (!$u)
        <a class="btn btn--primary btn--block" href="{{ url('/daftar') }}">Daftar</a>
        <a class="btn btn--ghost btn--block" href="{{ url('/login') }}">Masuk</a>
      @else
        <button type="button" class="rail__logout" data-action="logout"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M15 17l5-5-5-5M20 12H9M12 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h7"/></svg><span>Keluar</span></button>
      @endif
    </div>
  </aside>

  <div class="center">
    <header class="topbar">
      <a class="wordmark wordmark--top" href="{{ url('/') }}" aria-label="Narasa, ke beranda">nara<span>s</span>a</a>
      @if ($isAdmin)<h1 class="topbar__title">{{ $title }}</h1>@endif
      <form class="search search--top" role="search" action="{{ url('/resep') }}" method="get">
        <label class="sr-only" for="top-q">Cari resep</label>
        <input id="top-q" name="q" type="search" placeholder="Cari resep…" autocomplete="off">
        <button type="submit" class="icon-btn" aria-label="Cari"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5"/></svg></button>
      </form>
      <div class="topbar__tools">
        <button type="button" class="icon-btn topbar__theme" data-action="theme" aria-label="Ganti tema terang atau gelap">
          <svg class="i-sun" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
          <svg class="i-moon" aria-hidden="true" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>
        </button>
        @if ($u)
        <a class="icon-btn bell" href="{{ url('/notifikasi') }}" aria-label="Notifikasi{!! $u['unread'] ? ', ' . (int) $u['unread'] . ' belum dibaca' : '' !!}">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0"/></svg>
          @if ($u['unread'])<span class="bell__count" aria-hidden="true">{!! (int) $u['unread'] > 9 ? '9+' : (int) $u['unread'] !!}</span>@endif
        </a>
        <div class="usermenu">
          <button type="button" class="usermenu__btn" data-toggle="usermenu" aria-controls="usermenu" aria-expanded="false" aria-label="Menu akun {{ $u['name'] }}">
            <span class="avatar avatar--sm" data-avatar="{{ $u['avatar'] ?? '' }}" data-name="{{ $u['name'] }}"></span>
          </button>
          <div class="usermenu__panel" id="usermenu" hidden>
            <p class="usermenu__name">{{ $u['name'] }}<span>{{ '@'.$u['username'] }}</span></p>
            <a href="{{ url('/u/' . $u['username']) }}">Profil saya</a>
            @if ($isCreator)<a href="{{ url('/kreator/resep') }}">Resep saya</a>@endif
            <a href="{{ url('/komentar-saya') }}">Riwayat komentar</a>
            <a href="{{ url('/pengaturan') }}">Pengaturan</a>
            @if ($u['role'] === 'admin')<a href="{{ url('/admin') }}">Panel admin</a>@endif
            <button type="button" data-action="logout">Keluar</button>
          </div>
        </div>
        @else
        <a class="btn btn--primary btn--sm topbar__login" href="{{ url('/login') }}">Masuk</a>
        @endif
      </div>
    </header>
    <main id="main" class="{!! $isAdmin ? 'admin-content' : '' !!}" data-page="{{ $page }}" tabindex="-1">
      <div class="state state--loading" role="status"><span class="spinner" aria-hidden="true"></span> Memuat…</div>
    </main>
  </div>

  @if (!$isAdmin)
  <aside class="side" id="side" aria-label="Resep populer dan kreator pilihan">
    <section class="side__block" aria-labelledby="side-pop">
      <h2 id="side-pop">Resep populer</h2>
      <div id="side-popular"></div>
    </section>
    <section class="side__block" aria-labelledby="side-chef">
      <div class="side__head"><h2 id="side-chef">Kreator pilihan</h2>@if ($u)<a href="{{ url('/member') }}">Lihat semua</a>@endif </div>
      <div id="side-creators"></div>
    </section>
  </aside>
  @endif
</div>

@if (!$isAdmin)
<nav class="tabbar" aria-label="Menu bawah">
  <a href="{{ url('/') }}"{!! $boot['path'] === '/' ? ' aria-current="page"' : '' !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg><span>Beranda</span></a>
  <a href="{{ url('/resep') }}"{!! $navActive('/resep') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><span>Resep</span></a>
  @if ($isCreator)
  <a class="tabbar__plus" href="{{ url('/kreator/resep/baru') }}" aria-label="Tulis resep"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></a>
  @endif
  <a href="{{ url($u ? '/menu' : '/login?next=%2Fmenu') }}"{!! $navActive('/menu') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg><span>Harian</span></a>
  <a href="{{ url($u ? '/u/' . $u['username'] : '/login') }}"{!! $u ? $navActive('/u/') : '' !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M19 21a7 7 0 0 0-14 0M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/></svg><span>{!! $u ? 'Profil' : 'Masuk' !!}</span></a>
</nav>
@else
<nav class="tabbar tabbar--admin" aria-label="Menu admin bawah">
  <a href="{{ url('/admin') }}"{!! $boot['path'] === '/admin' ? ' aria-current="page"' : '' !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 8h6V4h-6z"/></svg><span>Dashboard</span></a>
  <a href="{{ url('/admin/verifikasi') }}"{!! $navActive('/admin/verifikasi') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 12l2 2 4-4M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/></svg><span>Verifikasi</span></a>
  <a href="{{ url('/admin/pengguna') }}"{!! $navActive('/admin/pengguna') !!}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M17 20a5 5 0 0 0-10 0M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/></svg><span>Pengguna</span></a>
  <button type="button" data-toggle="admin-more" aria-controls="admin-more" aria-expanded="false"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg><span>Lainnya</span></button>
  <div class="admin-more" id="admin-more" hidden>
    <a href="{{ url('/admin/resep') }}">Kelola resep</a>
    <a href="{{ url('/admin/kreator') }}">Pengajuan kreator</a>
    <a href="{{ url('/admin/komentar') }}">Komentar dan rating</a>
    <a href="{{ url('/admin/laporan') }}">Laporan</a>
    <a href="{{ url('/admin/kategori') }}">Kategori</a>
    <a href="{{ url('/admin/provinsi') }}">Provinsi</a>
    <a href="{{ url('/') }}">Lihat situs</a>
    <button type="button" data-action="logout">Keluar</button>
  </div>
</nav>
@endif
@endif
<div class="toast-region" aria-live="polite" aria-atomic="false"></div>
</body>
</html>
