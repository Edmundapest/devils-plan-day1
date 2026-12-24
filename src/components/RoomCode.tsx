import { useEffect, useState } from 'react';
import { copyText, roomUrl, shareLink } from '../lib/util';
import { IconCopy, IconShare } from './Icons';
import { toast } from './ui';

export function RoomCode({
  code,
  game,
  label = 'Room code',
  compact,
}: {
  code: string;
  game: string;
  label?: string;
  compact?: boolean;
}) {
  const [qr, setQr] = useState('');
  const url = roomUrl(code, game);

  useEffect(() => {
    let dead = false;
    import('qrcode')
      .then((m) =>
        m.toDataURL(url, {
          margin: 1,
          width: 240,
          color: { dark: '#15201B', light: '#F3E7CE' },
        }),
      )
      .then((d) => {
        if (!dead) setQr(d);
      })
      .catch(() => undefined);
    return () => {
      dead = true;
    };
  }, [url]);

  const onCopy = async () => {
    (await copyText(url)) ? toast('Link copied', 'good') : toast('Could not copy the link', 'v');
  };
  const onShare = async () => {
    const res = await shareLink('The Devil’s Plan · Day One', `Join my table. Code ${code}`, url);
    if (res === 'copied') toast('Link copied', 'good');
    if (res === 'failed') toast('Could not share the link', 'v');
  };

  return (
    <div className={`roomcode ${compact ? 'roomcode-compact' : ''}`}>
      <div className="roomcode-main">
        <div>
          <div className="roomcode-label">{label}</div>
          <div className="roomcode-letters display" aria-label={`Room code ${code.split('').join(' ')}`}>
            {code.split('').map((ch, i) => (
              <span key={i}>{ch}</span>
            ))}
          </div>
          <p className="roomcode-hint">Friends enter this code on their own phone.</p>
        </div>
        {qr && !compact && (
          <div className="roomcode-qr">
            <img src={qr} alt={`QR code to join room ${code}`} width={92} height={92} />
            <span>Scan to join</span>
          </div>
        )}
      </div>
      <div className="btn-row roomcode-actions">
        <button className="btn btn-v btn-sm" onClick={onShare}>
          <IconShare width={18} height={18} />
          Share invite
        </button>
        <button className="btn btn-line btn-sm" onClick={onCopy}>
          <IconCopy width={18} height={18} />
          Copy link
        </button>
      </div>
    </div>
  );
}
