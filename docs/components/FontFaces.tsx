import regular from '../styles/fonts/MapleMono-Regular.woff2';
import medium from '../styles/fonts/MapleMono-Medium.woff2';
import bold from '../styles/fonts/MapleMono-Bold.woff2';

const faces = [
  { weight: 400, url: regular },
  { weight: 500, url: medium },
  { weight: 700, url: bold },
];

export default function FontFaces() {
  return (
    <style>
      {faces
        .map(
          (face) =>
            `@font-face { font-family: 'Maple Mono'; src: url('${face.url}') format('woff2'); font-weight: ${face.weight}; font-style: normal; font-display: swap; }`,
        )
        .join('\n')}
    </style>
  );
}
