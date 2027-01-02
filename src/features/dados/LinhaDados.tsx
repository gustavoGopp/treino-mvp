import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icone } from '../app/icones';

export function LinhaDados({ titulo, children, para, aoTocar }: { titulo: string; children?: ReactNode; para?: string; aoTocar?: () => void }) {
  const corpo = (
    <>
      <span>
        <b>{titulo}</b>
        {children !== undefined && <small>{children}</small>}
      </span>
      <span className="seta" aria-hidden="true">
        <Icone nome="chevron-right" />
      </span>
    </>
  );
  return (
    <li>
      {para ? (
        <Link to={para}>
          {corpo}
        </Link>
      ) : (
        <button type="button" aria-haspopup="dialog" onClick={aoTocar}>
          {corpo}
        </button>
      )}
    </li>
  );
}
