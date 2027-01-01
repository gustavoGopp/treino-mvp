import { Component, Suspense, lazy, type ReactNode } from 'react';
import { imagem3d } from '../app/boneco3d';
import type { PropsPalco3d } from './Palco3d';

// O lugar do movimento em 3D nas telas: enquanto a biblioteca e o corpo chegam, a imagem parada do exercício; se não
// chegarem, a tela recebe o aviso (aoFalhar) e mostra o desenho do Boneco.
const Palco3d = lazy(() => import('./Palco3d'));

class SeFalhar extends Component<{ aoFalhar: () => void; children: ReactNode }, { falhou: boolean }> {
  state = { falhou: false };
  static getDerivedStateFromError = () => ({ falhou: true });
  componentDidCatch() {
    this.props.aoFalhar();
  }
  render() {
    return this.state.falhou ? null : this.props.children;
  }
}

export function Movimento3d(p: PropsPalco3d) {
  return (
    <SeFalhar aoFalhar={p.aoFalhar}>
      {/* some quando o palco faz o primeiro quadro (styles.css, `[data-pronto]`) */}
      <img className="espera3d" src={imagem3d(p.animacaoId)} alt="" />
      <Suspense fallback={null}>
        <Palco3d {...p} />
      </Suspense>
    </SeFalhar>
  );
}
