# OSN Photo Studio

A starter web app for batch-processing football photography with OSN branding.

## Included in this starter

- Multi-image upload.
- 10 starter color looks, including ELITE BLUE and OSN SIGNATURE.
- Filter strength control.
- Select one cover image.
- Apply the supplied transparent `TRAINING` cover artwork to the selected cover.
- Apply the supplied transparent OSN side watermark artwork to the other photos.
- Export processed images and the Facebook caption together as a ZIP.
- Responsive Arabic RTL interface.
- Safe placeholder endpoint for future Facebook publishing.

## Important notes

1. The two PNG files in `public/templates/` are the exact transparent images supplied by the user.
2. The current browser image engine uses Canvas and exports JPEG at quality 94. This is a practical starter, not a RAW workflow. JPEG metadata/EXIF is not preserved by Canvas export.
3. The current “Facebook” button is intentionally a setup notice. Direct publishing is **not enabled** until a secure server and Meta app are configured. Do not add Page Access Tokens to frontend code or commit secrets to GitHub.
4. The initial template composition fills the image canvas while preserving template proportions. For photos with aspect ratios other than 3:4, the template is center-cropped to fill the frame. Review output before publishing.

## Run locally

Install Node.js 20 or later, then:

```bash
npm install
npm run dev
```

Open the local URL shown by Vite.

Build for production:

```bash
npm run build
npm run preview
```

Optional placeholder API:

```bash
npm run server
```

## Push to GitHub

Create an empty GitHub repository, then from this project folder:

```bash
git init
git add .
git commit -m "Initial OSN Photo Studio"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

## Suggested next development milestones

### 1. Improve image processing
- Add HSL controls, RGB curves, white balance, grain, sharpening and lens correction.
- Add Web Workers or a server-side queue for large batches.
- Add a true before/after comparison.
- Add output-size and JPEG/PNG quality controls.
- Preserve EXIF metadata if required.

### 2. Improve template controls
- Allow separate cover and watermark enable/disable controls.
- Allow scale, position and opacity adjustment.
- Add a preview for portrait and landscape images.
- Confirm whether the cover artwork should also receive the side watermark.

### 3. Facebook publishing
Use the official Meta Graph API and follow the current Meta documentation:
- Create/configure a Meta app.
- Authenticate an authorized Page administrator.
- Request only the Page permissions required for publishing.
- Obtain and securely store a Page Access Token on the server.
- Implement upload/publishing server-side and return per-photo success/failure.
- Never expose tokens in React, browser storage, GitHub, or client logs.

The exact publishing API flow and permissions depend on the Meta app type and current Graph API version. Verify them in Meta's official documentation before implementation.
