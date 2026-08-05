const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

async function buildIcons() {
  const jpgPath = path.join(__dirname, '../src/assets/images/app_logo_pwa_1785946926088.jpg');
  const hasJpg = fs.existsSync(jpgPath);
  console.log('Has generated JPG:', hasJpg);

  // High quality SVG Vector logo
  const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0f172a"/>
        <stop offset="50%" stop-color="#020617"/>
        <stop offset="100%" stop-color="#1e1b4b"/>
      </linearGradient>
      <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#fef08a"/>
        <stop offset="30%" stop-color="#f59e0b"/>
        <stop offset="70%" stop-color="#d97706"/>
        <stop offset="100%" stop-color="#b45309"/>
      </linearGradient>
      <linearGradient id="barberRed" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#ef4444"/>
        <stop offset="100%" stop-color="#991b1b"/>
      </linearGradient>
      <linearGradient id="barberBlue" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#3b82f6"/>
        <stop offset="100%" stop-color="#1e3a8a"/>
      </linearGradient>
      <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="8" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
    </defs>

    <!-- Background Card -->
    <rect width="512" height="512" rx="128" fill="url(#bgGrad)"/>
    <rect x="16" y="16" width="480" height="480" rx="112" fill="none" stroke="url(#goldGrad)" stroke-width="6" opacity="0.4"/>

    <!-- Subtle barber pole stripes background motif -->
    <g opacity="0.12">
      <path d="M120 400 L200 112 H230 L150 400 Z" fill="url(#barberRed)"/>
      <path d="M220 400 L300 112 H330 L250 400 Z" fill="#ffffff"/>
      <path d="M320 400 L400 112 H430 L350 400 Z" fill="url(#barberBlue)"/>
    </g>

    <!-- Main Scissors & Crown Icon -->
    <g transform="translate(256, 220)" filter="url(#glow)">
      <!-- Crown Top -->
      <path d="M -50 -110 L -30 -70 L 0 -120 L 30 -70 L 50 -110 L 40 -50 L -40 -50 Z" fill="url(#goldGrad)"/>
      
      <!-- Scissors Left Blade -->
      <path d="M -15 -50 L 80 80 A 28 28 0 1 1 50 110 L -25 -20 Z" fill="url(#goldGrad)"/>
      <!-- Scissors Right Blade -->
      <path d="M 15 -50 L -80 80 A 28 28 0 1 0 -50 110 L 25 -20 Z" fill="url(#goldGrad)"/>
      
      <!-- Scissors Pivot Screw -->
      <circle cx="0" cy="15" r="12" fill="#020617" stroke="url(#goldGrad)" stroke-width="5"/>
    </g>

    <!-- Brand Name Text -->
    <text x="256" y="420" font-family="'Montserrat', 'Inter', 'Segoe UI', sans-serif" font-weight="900" font-size="42" letter-spacing="4" fill="url(#goldGrad)" text-anchor="middle">
      MARCAÍ
    </text>
    <text x="256" y="450" font-family="'Inter', sans-serif" font-weight="600" font-size="16" letter-spacing="6" fill="#94a3b8" text-anchor="middle">
      SALÃO &amp; BARBEARIA
    </text>
  </svg>`;

  fs.writeFileSync(path.join(__dirname, '../public/icon.svg'), svgContent);
  console.log('Saved public/icon.svg');

  // Input source for PNG conversion - using the sharp image processing pipeline
  let inputSource;
  if (hasJpg) {
    console.log('Using generated AI image for high res conversion...');
    inputSource = jpgPath;
  } else {
    inputSource = Buffer.from(svgContent);
  }

  const publicDir = path.join(__dirname, '../public');

  // Convert and output REAL PNG files with valid PNG headers
  await sharp(inputSource)
    .resize(192, 192, { fit: 'cover' })
    .png({ quality: 100, compressionLevel: 8 })
    .toFile(path.join(publicDir, 'icon-192.png'));
  console.log('Generated valid PNG public/icon-192.png');

  await sharp(inputSource)
    .resize(512, 512, { fit: 'cover' })
    .png({ quality: 100, compressionLevel: 8 })
    .toFile(path.join(publicDir, 'icon-512.png'));
  console.log('Generated valid PNG public/icon-512.png');

  await sharp(inputSource)
    .resize(512, 512, { fit: 'cover' })
    .png({ quality: 100, compressionLevel: 8 })
    .toFile(path.join(publicDir, 'icon.png'));
  console.log('Generated valid PNG public/icon.png');

  await sharp(inputSource)
    .resize(180, 180, { fit: 'cover' })
    .png({ quality: 100, compressionLevel: 8 })
    .toFile(path.join(publicDir, 'apple-touch-icon.png'));
  console.log('Generated valid PNG public/apple-touch-icon.png');

  await sharp(inputSource)
    .resize(64, 64, { fit: 'cover' })
    .png({ quality: 100 })
    .toFile(path.join(publicDir, 'favicon.ico'));
  console.log('Generated valid public/favicon.ico');
}

buildIcons().catch(err => {
  console.error('Error building icons:', err);
  process.exit(1);
});
