<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Province;
use App\Models\Recipe;
use App\Models\Story;
use App\Models\User;
use App\Support\Narasa;
use Illuminate\Database\Seeder;

/**
 * Data awal: kategori, 38 provinsi, tiga akun demo, dan beberapa resep contoh.
 * Akun demo ditandai jelas agar tidak dikira pengguna sungguhan.
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        foreach (['Daging', 'Ayam', 'Ikan', 'Sayur', 'Kue dan Jajanan', 'Sambal'] as $c) {
            Category::create(['name' => $c, 'slug' => Narasa::uniqueSlug($c, 'categories')]);
        }
        $provinces = ['Aceh', 'Sumatera Utara', 'Sumatera Barat', 'Riau', 'Kepulauan Riau', 'Jambi', 'Sumatera Selatan',
            'Kepulauan Bangka Belitung', 'Bengkulu', 'Lampung', 'DKI Jakarta', 'Jawa Barat', 'Banten', 'Jawa Tengah',
            'DI Yogyakarta', 'Jawa Timur', 'Bali', 'Nusa Tenggara Barat', 'Nusa Tenggara Timur', 'Kalimantan Barat',
            'Kalimantan Tengah', 'Kalimantan Selatan', 'Kalimantan Timur', 'Kalimantan Utara', 'Sulawesi Utara', 'Gorontalo',
            'Sulawesi Tengah', 'Sulawesi Barat', 'Sulawesi Selatan', 'Sulawesi Tenggara', 'Maluku', 'Maluku Utara', 'Papua',
            'Papua Barat', 'Papua Barat Daya', 'Papua Tengah', 'Papua Pegunungan', 'Papua Selatan'];
        foreach ($provinces as $i => $p) {
            Province::create(['name' => $p, 'is_active' => true, 'sort_order' => $i + 1]);
        }

        $accounts = [
            ['Admin Narasa', 'admin', 'admin@narasa.test', 'admin12345', 'admin', 'Akun admin demo.'],
            ['Dapur Demo', 'dapurdemo', 'kreator@narasa.test', 'kreator12345', 'community', 'Akun kreator demo berisi resep contoh.'],
            ['Member Demo', 'memberdemo', 'member@narasa.test', 'member12345', 'member', 'Akun member demo.'],
        ];
        $ids = [];
        foreach ($accounts as [$name, $username, $email, $pass, $role, $bio]) {
            $ids[$username] = User::create([
                'name' => $name, 'username' => $username, 'email' => $email, 'password' => $pass,
                'role' => $role, 'status' => 'active', 'bio' => $bio, 'email_notify' => [],
            ])->id;
        }

        $cat = fn (string $n) => Category::where('name', $n)->value('id');
        $prov = fn (string $n) => Province::where('name', $n)->value('id');

        $recipes = [
            [
                'Rendang Daging Sapi', 'Daging', 'Sumatera Barat', 6, 240, 'sulit', 'approved',
                'Daging sapi dimasak perlahan dalam santan dan bumbu sampai kering dan berwarna cokelat gelap. Kuncinya sabar mengaduk dengan api kecil.',
                [['daging sapi bagian paha', '1', 'kg'], ['santan kental dari 2 butir kelapa', '1', 'liter'], ['bawang merah', '12', 'butir'], ['bawang putih', '6', 'siung'], ['cabai merah keriting', '15', 'buah'], ['jahe', '3', 'cm'], ['lengkuas, memarkan', '4', 'cm'], ['kunyit', '2', 'cm'], ['serai, memarkan', '2', 'batang'], ['daun jeruk', '5', 'lembar'], ['daun kunyit, simpulkan', '1', 'lembar'], ['asam kandis', '2', 'buah'], ['garam', '2', 'sdt']],
                ['Wajan besar', 'Ulekan atau blender', 'Spatula kayu'],
                ['Potong daging melawan serat, ukuran sekitar 4 x 4 cm.', 'Haluskan bawang merah, bawang putih, cabai, jahe, dan kunyit.', 'Masukkan santan, bumbu halus, serai, lengkuas, daun jeruk, daun kunyit, dan asam kandis ke wajan. Masak sambil diaduk sampai mendidih.', 'Masukkan daging. Masak dengan api sedang sambil sesekali diaduk agar santan tidak pecah.', 'Setelah santan menyusut dan berminyak, kecilkan api. Aduk lebih sering supaya bagian bawah tidak gosong.', 'Masak terus sampai bumbu kering, menempel di daging, dan warnanya cokelat gelap. Tambahkan garam lalu koreksi rasa.'],
            ],
            [
                'Soto Ayam Lamongan', 'Ayam', 'Jawa Timur', 4, 75, 'sedang', 'approved',
                'Soto berkuah kuning bening dengan taburan koya dari kerupuk udang dan bawang putih goreng.',
                [['ayam kampung', '1/2', 'ekor'], ['air', '2', 'liter'], ['bawang merah', '6', 'butir'], ['bawang putih', '4', 'siung'], ['kunyit', '3', 'cm'], ['jahe', '2', 'cm'], ['kemiri sangrai', '3', 'butir'], ['serai, memarkan', '2', 'batang'], ['daun jeruk', '4', 'lembar'], ['kerupuk udang untuk koya', '50', 'gram'], ['bawang putih goreng untuk koya', '2', 'sdm'], ['soun, tauge, kol, telur rebus', '', 'secukupnya']],
                ['Panci', 'Ulekan atau blender', 'Saringan'],
                ['Rebus ayam dengan air sampai empuk. Angkat ayam, saring kaldunya.', 'Haluskan bawang merah, bawang putih, kunyit, jahe, dan kemiri. Tumis sampai harum bersama serai dan daun jeruk.', 'Masukkan tumisan bumbu ke kaldu. Didihkan, beri garam, lalu koreksi rasa.', 'Goreng ayam sebentar, lalu suwir.', 'Untuk koya, haluskan kerupuk udang bersama bawang putih goreng sampai seperti bubuk.', 'Tata soun, tauge, kol, suwiran ayam, dan telur di mangkuk. Siram kuah panas dan taburi koya.'],
            ],
            [
                'Gado-Gado Betawi', 'Sayur', 'DKI Jakarta', 4, 45, 'mudah', 'approved',
                'Sayuran rebus dengan saus kacang yang diulek, disajikan dengan lontong, tahu, tempe, dan kerupuk.',
                [['kacang tanah goreng', '200', 'gram'], ['cabai rawit', '3', 'buah'], ['bawang putih goreng', '2', 'siung'], ['gula merah', '50', 'gram'], ['air asam jawa', '2', 'sdm'], ['air hangat', '200', 'ml'], ['kangkung, kol, tauge, kacang panjang', '', 'secukupnya'], ['kentang rebus', '2', 'buah'], ['tahu dan tempe goreng', '', 'secukupnya'], ['lontong', '2', 'buah'], ['telur rebus', '2', 'butir']],
                ['Ulekan', 'Panci', 'Piring saji'],
                ['Rebus sayuran satu per satu sampai matang tetapi masih renyah. Tiriskan.', 'Ulek kacang, cabai, dan bawang putih goreng sampai halus.', 'Tambahkan gula merah, air asam, garam, dan air hangat sedikit demi sedikit sampai saus mengental.', 'Tata lontong, sayuran, kentang, tahu, tempe, dan telur di piring.', 'Siram dengan saus kacang. Sajikan dengan kerupuk dan bawang goreng.'],
            ],
            [
                'Pempek Kapal Selam', 'Ikan', 'Sumatera Selatan', 5, 90, 'sulit', 'approved',
                'Adonan ikan tenggiri dan sagu berisi telur, disajikan dengan kuah cuko yang asam, manis, dan pedas.',
                [['daging ikan tenggiri giling', '500', 'gram'], ['tepung sagu', '250', 'gram'], ['air es', '200', 'ml'], ['garam', '2', 'sdt'], ['telur ayam untuk isian', '5', 'butir'], ['gula merah untuk cuko', '250', 'gram'], ['air untuk cuko', '500', 'ml'], ['bawang putih untuk cuko', '6', 'siung'], ['cabai rawit untuk cuko', '10', 'buah'], ['cuka', '2', 'sdm']],
                ['Baskom', 'Panci', 'Wajan', 'Saringan'],
                ['Campur ikan, air es, dan garam sampai rata. Masukkan sagu sedikit demi sedikit, aduk sampai bisa dibentuk.', 'Ambil adonan seukuran bola tenis, bentuk mangkuk, isi dengan telur kocok, lalu rapatkan.', 'Rebus pempek di air mendidih sampai mengapung. Angkat dan tiriskan.', 'Untuk cuko, rebus gula merah dengan air. Masukkan bawang putih dan cabai yang dihaluskan serta cuka. Saring.', 'Goreng pempek sebelum disajikan. Potong dan siram dengan cuko.'],
            ],
            [
                'Ayam Betutu', 'Ayam', 'Bali', 4, 120, 'sulit', 'approved',
                'Ayam utuh berbumbu base genep yang dibungkus daun pisang lalu dikukus dan dipanggang.',
                [['ayam kampung utuh', '1', 'ekor'], ['bawang merah', '10', 'butir'], ['bawang putih', '8', 'siung'], ['cabai merah', '6', 'buah'], ['cabai rawit', '8', 'buah'], ['kencur', '3', 'cm'], ['kunyit', '4', 'cm'], ['jahe', '3', 'cm'], ['lengkuas', '3', 'cm'], ['terasi', '1', 'sdt'], ['daun singkong rebus', '1', 'ikat'], ['daun pisang', '', 'secukupnya']],
                ['Ulekan atau blender', 'Kukusan', 'Oven atau teflon'],
                ['Haluskan semua bumbu, lalu tumis sampai matang dan harum.', 'Lumuri ayam dengan sebagian bumbu di luar dan dalam. Isi perut ayam dengan daun singkong yang dicampur sisa bumbu.', 'Bungkus ayam dengan daun pisang beberapa lapis.', 'Kukus selama 60 menit sampai daging empuk.', 'Panggang 20 sampai 30 menit agar bumbu meresap dan permukaan sedikit kering.'],
            ],
            [
                'Pepes Ikan Mas', 'Ikan', 'Jawa Barat', 4, 70, 'sedang', 'approved',
                'Ikan mas berbumbu kuning dengan kemangi, dibungkus daun pisang lalu dikukus dan dibakar sebentar.',
                [['ikan mas', '2', 'ekor'], ['air jeruk nipis', '1', 'sdm'], ['bawang merah', '8', 'butir'], ['bawang putih', '4', 'siung'], ['kemiri', '3', 'butir'], ['kunyit', '3', 'cm'], ['cabai rawit utuh', '10', 'buah'], ['tomat, iris', '1', 'buah'], ['daun kemangi', '2', 'ikat'], ['daun salam', '4', 'lembar'], ['daun pisang', '', 'secukupnya']],
                ['Ulekan', 'Kukusan', 'Lidi atau tusuk gigi'],
                ['Bersihkan ikan, lumuri air jeruk nipis dan garam, diamkan 15 menit.', 'Haluskan bawang merah, bawang putih, kemiri, dan kunyit.', 'Lumuri ikan dengan bumbu halus.', 'Letakkan ikan di atas daun pisang bersama daun salam, kemangi, tomat, dan cabai rawit. Bungkus dan semat dengan lidi.', 'Kukus 45 menit. Bakar sebentar di atas teflon agar daun sedikit gosong dan harum.'],
            ],
            [
                'Klepon Gula Merah', 'Kue dan Jajanan', 'Jawa Tengah', 6, 40, 'mudah', 'pending',
                'Bola ketan hijau berisi gula merah cair, dibalut kelapa parut. Resep ini masih menunggu verifikasi admin.',
                [['tepung ketan', '250', 'gram'], ['air daun suji', '200', 'ml'], ['gula merah, sisir halus', '100', 'gram'], ['kelapa parut kukus', '150', 'gram'], ['garam', '1/2', 'sdt']],
                ['Baskom', 'Panci'],
                ['Uleni tepung ketan dengan air suji sedikit demi sedikit sampai bisa dibentuk.', 'Ambil adonan, pipihkan, isi gula merah, lalu bulatkan.', 'Rebus sampai mengapung, angkat dan tiriskan.', 'Gulingkan di kelapa parut yang sudah diberi garam.'],
            ],
        ];


        foreach ($recipes as $i => [$title, $c, $p, $serv, $time, $diff, $status, $desc, $ings, $tools, $steps]) {
            $created = now()->subDays(count($recipes) - $i);
            $recipe = new Recipe([
                'user_id' => $ids['dapurdemo'], 'category_id' => $cat($c), 'province_id' => $prov($p),
                'title' => $title, 'slug' => Narasa::uniqueSlug($title, 'recipes'), 'description' => $desc,
                'servings' => $serv, 'cook_time_min' => $time, 'difficulty' => $diff, 'status' => $status,
                'published_at' => $status === 'approved' ? $created : null,
            ]);
            $recipe->created_at = $created;
            $recipe->updated_at = $created;
            $recipe->save();
            foreach ($ings as $n => [$name, $qty, $unit]) {
                $recipe->ingredients()->create(['name' => $name, 'quantity' => $qty, 'unit' => $unit, 'sort_order' => $n]);
            }
            foreach ($tools as $n => $t) {
                $recipe->tools()->create(['name' => $t, 'sort_order' => $n]);
            }
            foreach ($steps as $n => $s) {
                $recipe->steps()->create(['step_no' => $n + 1, 'instruction' => $s]);
            }
        }

        // Satu story teks contoh dari akun kreator demo agar baris story tidak kosong saat pertama dicoba.
        Story::create([
            'user_id' => $ids['dapurdemo'], 'type' => 'text', 'image' => null, 'bg' => 'terracotta',
            'caption' => 'Story contoh dari akun demo. Coba tekan suka atau tulis komentar.',
            'expires_at' => now()->addDay(),
        ]);
    }
}
