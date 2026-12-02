// Serviços padrão da BK Serviços & Sistemas (sem valores: tudo sob orçamento).
// Usados pelo Construtor de Sites da Área da Equipe (Designer → Construtor de Sites → Pacotes)
// enquanto nada tiver sido publicado por ele.
export const PACOTES = [
  { id: 'comunicacao', nome: 'Comunicação e audiovisual', itens: [
    { nome: 'Vídeo institucional', tag: 'Apresentação', destaque: true, det: ['roteiro, gravação e edição'], desc: 'Quem você é, o que faz e por que isso importa, do roteiro à edição, com uma equipe dedicada.' },
    { nome: 'Vídeo curto para redes', tag: 'Redes sociais', det: ['Reels, Shorts e TikTok'], desc: 'Gancho nos primeiros segundos, ritmo de rede social e uma chamada clara no fim.' },
    { nome: 'Cobertura de evento', tag: 'Ao vivo', det: ['gravação, fotos e vídeo-resumo'], desc: 'Registro completo do evento, com entrega rápida para as redes.' },
    { nome: 'Transmissão ao vivo', tag: 'Ao vivo', det: ['YouTube ou Instagram'], desc: 'Seu evento no ar, com padrão de TV.' },
  ] },
  { id: 'tecnologia', nome: 'Sistemas e soluções tecnológicas', itens: [
    { nome: 'Site para empresas', tag: 'BK WebBuilder', destaque: true, det: ['rápido no celular', 'WhatsApp em cada seção'], desc: 'Landing page, site institucional ou cardápio digital, com a cara da sua marca.' },
    { nome: 'Chatbot de WhatsApp', tag: 'Atendimento', det: ['respostas automáticas'], desc: 'Atendimento automático para as perguntas de sempre, sem deixar o cliente esperando.' },
    { nome: 'Aplicativos e sistemas', tag: 'Sob medida', det: ['Android, web e painel de gestão'], desc: 'Quando o negócio pede um sistema próprio, a gente desenha e constrói junto com você.' },
    { nome: 'Soluções com inteligência artificial', tag: 'IA', det: ['automação de tarefas'], desc: 'Automação e aplicações com IA para ganhar tempo no dia a dia.' },
  ] },
  { id: 'eventos', nome: 'Eventos', itens: [
    { nome: 'Organização e gestão de eventos', tag: 'Eventos', destaque: true, det: ['planejamento à execução'], desc: 'Eventos e torneios para o público gamer, geek, de ciência e tecnologia.' },
    { nome: 'Sistema de gestão de evento', tag: 'Tecnologia', det: ['inscrições e controle'], desc: 'Ferramenta própria para organizar inscrições, programação e participantes.' },
  ] },
  { id: 'treinamentos', nome: 'Treinamentos', itens: [
    { nome: 'Treinamento em IA', tag: 'Equipes', det: ['presencial ou remoto'], desc: 'Uso prático de inteligência artificial no trabalho da sua equipe.' },
    { nome: 'Aulas de produção audiovisual', tag: 'Mentoria', det: ['captação e edição'], desc: 'Do roteiro à edição, para quem quer produzir os próprios vídeos.' },
  ] },
];

export const ADICIONAIS = [
  'Registro de domínio próprio',
  'Textos escritos pela BK',
  'Fotos e vídeo do negócio',
  'E-mail profissional',
  'Entrega expressa (sujeita à agenda)',
];
