import { useEffect, useState } from 'react';
import { useStore } from './store';
import { useQuizzes } from './hooks/useQuizzes';
import Admin from './Admin';
import Projector from './Projector';
import { LobbyJoin } from './components/lobby/LobbyJoin';
import { LobbyHost } from './components/lobby/LobbyHost';
import { QuizLibrary } from './components/quiz/QuizLibrary';

export default function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const f = () => setHash(location.hash);
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);

  const isStudentRoute = hash.startsWith('#/entrar');
  const store = useStore({ enableSync: !isStudentRoute });
  const quizStore = useQuizzes({ enableSync: !isStudentRoute });

  if (hash.startsWith('#/projetor')) {
    return <Projector {...store} />;
  }

  if (isStudentRoute) {
    return <LobbyJoin />;
  }

  if (hash.startsWith('#/lobby')) {
    return <LobbyHost {...store} quizzes={quizStore.quizzes} />;
  }

  if (hash.startsWith('#/questionarios')) {
    return <QuizLibrary {...quizStore} />;
  }

  return <Admin {...store} quizCount={quizStore.quizzes.length} />;
}
