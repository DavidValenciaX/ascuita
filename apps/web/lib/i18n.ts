/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { create } from 'zustand';

export type Language = 'en' | 'es';

type Translations = {
    [key in Language]: {
        [key: string]: string;
    };
};

export const translations: Translations = {
    en: {
        sources: 'Sources',
        searchSuggestions: 'Google search suggestions',
        fixedConversationVoice: 'This conversation uses the voice configured by the app.',
        // Header
        language: 'English',
        defaultAgentName: 'Ascuita',
        edit: 'Edit',
        deleteAgent: 'Delete',
        deleteAgentConfirmTitle: 'Delete agent?',
        deleteAgentConfirm: 'Delete this agent? This cannot be undone.',
        deleteAgentCascadeConfirm:
            'This agent is used by {count} saved conversations. If you delete it, those conversations will also be deleted. This cannot be undone.',
        presets: 'Presets',
        yourAgents: 'Your agents',
        noneYet: 'None yet.',
        newAgent: 'New agent',
        saveAgent: 'Save & select',
        agentNameRequired: 'Please enter a name for the agent.',
        agentPersonalityRequired: 'Please enter a personality description.',
        yourName: 'Your name',
        settings: 'Settings',
        // UserSettings
        userSettingsTitle:
            'This is a simple tool that allows you to design, test, and banter with custom AI characters on the fly.',
        optionalInfo: 'Adding this optional info makes the experience more fun:',
        yourInfo: 'Your info',
        namePlaceholder: 'What do you like to be called?',
        infoPlaceholder:
            'Things we should know about you… Likes, dislikes, hobbies, interests, favorite movies, books, tv shows, foods, etc.',
        profileAccountDesc: 'This information comes from your Firebase/Google account and is synced automatically.',
        profileOptionalDesc: 'These optional fields are specific to Ascuita. Only save them if you want a more personalized experience.',
        profileProvider: 'Sign-in provider',
        profileProviderGoogle: 'Google',
        profileProviderPassword: 'Email and password',
        profileEmailStatus: 'Email status',
        profileEmailVerified: 'Verified',
        profileEmailNotVerified: 'Not verified',
        profileFirebaseName: 'Account name',
        profileUnavailable: 'Not available',
        profilePhotoAlt: 'Profile photo',
        profileNickname: 'How Ascuita should call you',
        profileNicknamePlaceholder: 'Optional nickname or preferred name',
        profileAboutYou: 'Optional information about you',
        profileAboutYouPlaceholder: 'Optional context such as interests, preferences, hobbies, goals, or things you want Ascuita to remember about you.',
        accountSignOut: 'Sign out',
        accountSigningOut: 'Signing out...',
        accountDelete: 'Delete account and data',
        accountDeleteDescription:
            'This permanently deletes your Ascuita data, conversations, agents, memories, and Firebase account.',
        accountSignOutError: 'Could not sign out. Please try again.',
        accountDeleteConfirmTitle: 'Delete account?',
        accountDeleteConfirm:
            'Delete your Ascuita account and all associated data? This cannot be undone.',
        accountDeleting: 'Deleting account...',
        accountDeleteError: 'The account could not be deleted. Please try again.',
        accountDeletionTitle: 'Delete your Ascuita account',
        accountDeletionIntro:
            'Use this page to permanently delete your Ascuita account and associated data without reinstalling the app.',
        accountDeletionSignIn: 'Sign in with Google to continue',
        accountDeletionDelete: 'Delete account and data',
        accountDeletionSignedIn: 'Signed in as {email}',
        accountDeletionSuccess:
            'Your Ascuita account and associated data have been deleted.',
        accountDeletionError:
            'We could not delete your account. Please try again later.',
        tabMemories: 'Memories',
        memoriesTitle: 'Persistent memories',
        memoriesDesc: 'For signed-in users, Ascuita keeps concise, non-sensitive facts by default to personalize future conversations. You can turn this off at any time.',
        memoriesEnabled: 'Allow automatic memories',
        memoriesEnabledDesc: 'Ascuita may save useful long-term facts from your conversations. You can turn this off at any time.',
        memoriesDisabledDesc: 'Automatic memory saving is disabled. Existing memories remain available until you delete them.',
        memoriesEmpty: 'No memories saved yet.',
        memoriesLoginRequired: 'Sign in to manage persistent memories.',
        memoriesCategory: 'Category',
        memoriesDate: 'Updated',
        memoriesDelete: 'Delete memory',
        memoriesClear: 'Delete all memories',
        memoriesClearConfirmTitle: 'Delete all memories?',
        memoriesDeleteConfirmTitle: 'Delete memory?',
        memoriesDeleteConfirm: 'This memory will be permanently removed.',
        memoriesClearConfirm: 'Delete all persistent memories? This cannot be undone.',
        memoriesExport: 'Export memories',
        memoriesExportError: 'The memories could not be exported.',
        memoryCategoryPreference: 'Preference',
        memoryCategoryPersonalFact: 'Personal fact',
        memoryCategoryGoal: 'Goal',
        memoryCategoryContext: 'Context',
        letsGo: 'Let’s go!',
        // EditAgent
        name: 'Name',
        personality: 'Personality',
        personalityPlaceholder:
            'How should I act? Whatʼs my purpose? How would you describe my personality?',
        voice: 'Voice',
        selectColor: 'Select color',
        // SettingsPanel
        settingsPanelTitle: 'Settings',
        tabProfile: 'Profile',
        tabAgent: 'Agent',
        tabAgents: 'Agents',
        tabSpeech: 'Speech',
        tabAppearance: 'Appearance',
        tabLanguage: 'Language',
        tabChats: 'Chats',
        chatsTitle: 'Conversation history',
        chatsDesc: 'Your past conversations with the avatar.',
        chatsEmpty: 'No conversations yet. Start talking to create one.',
        chatsMessages: 'messages',
        chatsActive: 'Active',
        chatsEnded: 'Ended',
        chatsDelete: 'Delete',
        chatsView: 'View messages',
        chatsResume: 'Resume',
        chatsResumeHint: 'Resume this chat with the same conversation context and continue from where it stopped.',
        chatsBack: 'Back to list',
        chatsDeleteDisabled: 'Active conversations can only be deleted after they end.',
        chatsDeleteConfirmTitle: 'Delete conversation?',
        confirmCancel: 'Cancel',
        chatsDeleteConfirm: 'Delete this conversation? This cannot be undone.',
        chatsLoading: 'Loading messages...',
        chatsNoMessages: 'No messages in this conversation.',
        conversationAgentMissing:
            'This conversation uses an agent that no longer exists. Delete the conversation or recreate the agent to continue.',
        chatsYou: 'You',
        chatsAssistant: 'Assistant',
        newChat: 'New chat',
        toggleSidebar: 'Toggle chat history',
        sceneTheme: '3D space theme',
        sceneThemeDesc: 'Choose the default basic space behind the avatar.',
        sceneThemeLight: 'Light studio: soft, bright, and warm.',
        sceneThemeDark: 'Dark studio: the cozy space.',
        renderQuality: 'Graphics quality',
        renderQualityDesc: 'Lower quality makes the avatar smoother on modest phones and TVs.',
        renderQualityAuto: 'Automatic (recommended)',
        renderQualityAutoActive: 'Automatic: {tier}',
        renderQualityLow: 'Low: maximum smoothness',
        renderQualityMedium: 'Medium: balanced',
        renderQualityHigh: 'High: full effects',
        // ControlTray
        initializing: 'Initializing',
        connecting: 'Connecting',
        connectionError: 'Connection error',
        wsBlockedError: 'Could not open the WebSocket. Disable Brave Shields or ad blockers for this site, then try again.',
        preparingGreeting: 'Preparing greeting',
        preparingAudio: 'Preparing audio',
        audioWaiting: 'Tap to start',
        audioStart: 'Start a conversation',
        audioRetry: 'Try again',
        audioStarting: 'Activating audio…',
        audioPermissionTitle: 'Ascuita needs access to your microphone',
        audioReadyTitle: 'Ready to talk with Ascuita',
        audioPermissionWaiting: 'Allow microphone access to continue.',
        audioPermissionDenied: 'Microphone or audio access is blocked. Allow access in your browser’s site settings, then try again.',
        audioMicrophoneUnavailable: 'We could not access your microphone. Check that it is connected and not in use by another app, then try again.',
        audioUnsupported: 'Voice conversations are not available in this browser. Open Ascuita over HTTPS in an up-to-date browser.',
        audioStartError: 'We could not activate audio. Check your sound and microphone settings, then try again.',
        ready: 'Ready',
        signInRequired: 'Sign in required',
        streaming: 'Streaming',
        continueWithGoogle: 'Continue with Google',
        signingIn: 'Signing in...',
        trialEndedEyebrow: 'Free access finished',
        trialEndedTitle: 'Sign in to keep talking',
        trialEndedBody:
            'The free trial has ended. Sign in with Google to continue talking with the avatar.',
        // ErrorScreen
        errorGeneric: 'Something went wrong. Please try again.',
        errorQuota:
            'Gemini Live API in AI Studio has a limited free quota each day. Come back tomorrow to continue.',
        close: 'Close',
        // Legal
        legalTitle: 'Legal',
        legalPrivacy: 'Privacy Policy',
        legalTerms: 'Terms of Service',
        clickwrapAcceptTerms: 'I accept the Terms of Service.',
        clickwrapReadPrivacy: 'I have read and understand the Privacy Policy.',
        clickwrapRequired: 'Required',
    },
    es: {
        sources: 'Fuentes',
        searchSuggestions: 'Sugerencias de búsqueda de Google',
        fixedConversationVoice: 'Esta conversación utiliza la voz configurada por la aplicación.',
        // Header
        language: 'Español',
        defaultAgentName: 'Ascuita',
        edit: 'Editar',
        deleteAgent: 'Eliminar',
        deleteAgentConfirmTitle: '¿Eliminar agente?',
        deleteAgentConfirm: '¿Eliminar este agente? Esta acción no se puede deshacer.',
        deleteAgentCascadeConfirm:
            'Este agente está relacionado con {count} conversaciones guardadas. Si lo eliminas, esas conversaciones también se eliminarán. Esta acción no se puede deshacer.',
        presets: 'Preajustes',
        yourAgents: 'Tus agentes',
        noneYet: 'Aún no hay ninguno.',
        newAgent: 'Nuevo agente',
        saveAgent: 'Guardar y seleccionar',
        agentNameRequired: 'Por favor, ingresa un nombre para el agente.',
        agentPersonalityRequired: 'Por favor, ingresa una descripción de personalidad.',
        yourName: 'Tu nombre',
        settings: 'Configuración',
        // UserSettings
        userSettingsTitle:
            'Esta es una herramienta sencilla que te permite diseñar, probar y charlar con personajes de IA personalizados sobre la marcha.',
        optionalInfo: 'Agregar esta información opcional hace que la experiencia sea más divertida:',
        yourInfo: 'Tu información',
        namePlaceholder: '¿Cómo te gustaría que te llamen?',
        infoPlaceholder:
            'Cosas que deberíamos saber sobre ti... Gustos, aversiones, pasatiempos, intereses, películas favoritas, libros, programas de televisión, comidas, etc.',
        profileAccountDesc: 'Esta información viene de tu cuenta de Firebase/Google y se sincroniza automáticamente.',
        profileOptionalDesc: 'Estos campos opcionales son propios de Ascuita. Solo guárdalos si quieres una experiencia más personalizada.',
        profileProvider: 'Proveedor de acceso',
        profileProviderGoogle: 'Google',
        profileProviderPassword: 'Correo y contraseña',
        profileEmailStatus: 'Estado del correo',
        profileEmailVerified: 'Verificado',
        profileEmailNotVerified: 'No verificado',
        profileFirebaseName: 'Nombre de la cuenta',
        profileUnavailable: 'No disponible',
        profilePhotoAlt: 'Foto de perfil',
        profileNickname: 'Cómo quieres que Ascuita te llame',
        profileNicknamePlaceholder: 'Apodo o nombre preferido opcional',
        profileAboutYou: 'Información opcional sobre ti',
        profileAboutYouPlaceholder: 'Contexto opcional como intereses, preferencias, hobbies, objetivos o cosas que quieras que Ascuita recuerde sobre ti.',
        accountSignOut: 'Cerrar sesión',
        accountSigningOut: 'Cerrando sesión...',
        accountDelete: 'Eliminar cuenta y datos',
        accountDeleteDescription:
            'Esto elimina permanentemente tus datos de Ascuita, conversaciones, agentes, memorias y cuenta de Firebase.',
        accountSignOutError: 'No se pudo cerrar la sesión. Inténtalo de nuevo.',
        accountDeleteConfirmTitle: '¿Eliminar cuenta?',
        accountDeleteConfirm:
            '¿Eliminar tu cuenta de Ascuita y todos los datos asociados? Esta acción no se puede deshacer.',
        accountDeleting: 'Eliminando cuenta...',
        accountDeleteError: 'No se pudo eliminar la cuenta. Inténtalo de nuevo.',
        accountDeletionTitle: 'Eliminar tu cuenta de Ascuita',
        accountDeletionIntro:
            'Usa esta página para eliminar permanentemente tu cuenta de Ascuita y los datos asociados sin reinstalar la aplicación.',
        accountDeletionSignIn: 'Inicia sesión con Google para continuar',
        accountDeletionDelete: 'Eliminar cuenta y datos',
        accountDeletionSignedIn: 'Sesión iniciada como {email}',
        accountDeletionSuccess:
            'Tu cuenta de Ascuita y los datos asociados fueron eliminados.',
        accountDeletionError:
            'No pudimos eliminar tu cuenta. Inténtalo de nuevo más tarde.',
        tabMemories: 'Memorias',
        memoriesTitle: 'Memorias persistentes',
        memoriesDesc: 'Para usuarios registrados, Ascuita conserva por defecto datos breves y no sensibles para personalizar futuras conversaciones. Puedes desactivarlo en cualquier momento.',
        memoriesEnabled: 'Permitir memorias automáticas',
        memoriesEnabledDesc: 'Ascuita puede guardar datos útiles y duraderos de tus conversaciones. Puedes desactivarlo en cualquier momento.',
        memoriesDisabledDesc: 'El guardado automático está desactivado. Las memorias existentes permanecen hasta que las elimines.',
        memoriesEmpty: 'Todavía no hay memorias guardadas.',
        memoriesLoginRequired: 'Inicia sesión para gestionar tus memorias persistentes.',
        memoriesCategory: 'Categoría',
        memoriesDate: 'Actualizada',
        memoriesDelete: 'Eliminar memoria',
        memoriesClear: 'Eliminar todas las memorias',
        memoriesClearConfirmTitle: '¿Eliminar todas las memorias?',
        memoriesDeleteConfirmTitle: '¿Eliminar memoria?',
        memoriesDeleteConfirm: 'Esta memoria se eliminará permanentemente.',
        memoriesClearConfirm: '¿Eliminar todas las memorias persistentes? Esta acción no se puede deshacer.',
        memoriesExport: 'Exportar memorias',
        memoriesExportError: 'No se pudieron exportar las memorias.',
        memoryCategoryPreference: 'Preferencia',
        memoryCategoryPersonalFact: 'Dato personal',
        memoryCategoryGoal: 'Objetivo',
        memoryCategoryContext: 'Contexto',
        letsGo: '¡Vamos!',
        // EditAgent
        name: 'Nombre',
        personality: 'Personalidad',
        personalityPlaceholder:
            '¿Cómo debo actuar? ¿Cuál es mi propósito? ¿Cómo describirías mi personalidad?',
        voice: 'Voz',
        selectColor: 'Seleccionar color',
        // SettingsPanel
        settingsPanelTitle: 'Configuración',
        tabProfile: 'Perfil',
        tabAgent: 'Agente',
        tabAgents: 'Agentes',
        tabSpeech: 'Habla',
        tabAppearance: 'Apariencia',
        tabLanguage: 'Idioma',
        tabChats: 'Chats',
        chatsTitle: 'Historial de conversaciones',
        chatsDesc: 'Tus conversaciones anteriores con el avatar.',
        chatsEmpty: 'Aún no hay conversaciones. Empieza a hablar para crear una.',
        chatsMessages: 'mensajes',
        chatsActive: 'Activa',
        chatsEnded: 'Finalizada',
        chatsDelete: 'Eliminar',
        chatsView: 'Ver mensajes',
        chatsResume: 'Retomar',
        chatsResumeHint: 'Retoma este chat con el mismo contexto de conversación y continúa desde donde se quedó.',
        chatsBack: 'Volver a la lista',
        chatsDeleteDisabled: 'Las conversaciones activas solo se pueden eliminar cuando terminan.',
        chatsDeleteConfirmTitle: '¿Eliminar conversación?',
        confirmCancel: 'Cancelar',
        chatsDeleteConfirm: '¿Eliminar esta conversación? Esta acción no se puede deshacer.',
        chatsLoading: 'Cargando mensajes...',
        chatsNoMessages: 'No hay mensajes en esta conversación.',
        conversationAgentMissing:
            'Esta conversación usa un agente que ya no existe. Elimina la conversación o vuelve a crear el agente para continuar.',
        chatsYou: 'Tú',
        chatsAssistant: 'Asistente',
        newChat: 'Nuevo chat',
        toggleSidebar: 'Mostrar/ocultar historial',
        sceneTheme: 'Tema del espacio 3D',
        sceneThemeDesc: 'Elige el espacio básico que aparece detrás del avatar.',
        sceneThemeLight: 'Estudio claro: suave, luminoso y cálido.',
        sceneThemeDark: 'Estudio oscuro: el espacio acogedor.',
        renderQuality: 'Calidad gráfica',
        renderQualityDesc: 'Una calidad menor hace que el avatar vaya más fluido en móviles y televisores modestos.',
        renderQualityAuto: 'Automática (recomendada)',
        renderQualityAutoActive: 'Automática: {tier}',
        renderQualityLow: 'Baja: máxima fluidez',
        renderQualityMedium: 'Media: equilibrada',
        renderQualityHigh: 'Alta: todos los efectos',
        // ControlTray
        initializing: 'Inicializando',
        connecting: 'Conectando',
        connectionError: 'Error de conexión',
        wsBlockedError: 'No se pudo abrir el WebSocket. Desactiva Brave Shields o bloqueadores de anuncios para este sitio y vuelve a intentarlo.',
        preparingGreeting: 'Preparando saludo',
        preparingAudio: 'Preparando audio',
        audioWaiting: 'Toca para empezar',
        audioStart: 'Empezar a conversar',
        audioRetry: 'Volver a intentar',
        audioStarting: 'Activando el audio…',
        audioPermissionTitle: 'Ascuita requiere acceso al micrófono',
        audioReadyTitle: 'Todo listo para conversar con Ascuita',
        audioPermissionWaiting: 'Permite el acceso al micrófono para continuar.',
        audioPermissionDenied: 'El acceso al micrófono o al audio está bloqueado. Permítelo en los ajustes del sitio de tu navegador y vuelve a intentarlo.',
        audioMicrophoneUnavailable: 'No pudimos acceder al micrófono. Comprueba que esté conectado y que otra aplicación no lo esté usando, y vuelve a intentarlo.',
        audioUnsupported: 'Las conversaciones por voz no están disponibles en este navegador. Abre Ascuita mediante HTTPS en un navegador actualizado.',
        audioStartError: 'No pudimos activar el audio. Revisa los ajustes de sonido y micrófono y vuelve a intentarlo.',
        ready: 'Listo',
        signInRequired: 'Inicia sesión para continuar',
        streaming: 'Transmitiendo',
        continueWithGoogle: 'Continuar con Google',
        signingIn: 'Iniciando sesión...',
        trialEndedEyebrow: 'Acceso gratuito terminado',
        trialEndedTitle: 'Inicia sesión para seguir hablando',
        trialEndedBody:
            'La prueba gratuita ya terminó. Inicia sesión con Google para seguir conversando con el avatar.',
        // ErrorScreen
        errorGeneric: 'Algo salió mal. Por favor, inténtalo de nuevo.',
        errorQuota:
            'La API de Gemini Live en AI Studio tiene una cuota gratuita limitada cada día. Vuelve mañana para continuar.',
        close: 'Cerrar',
        // Legal
        legalTitle: 'Legal',
        legalPrivacy: 'Política de Privacidad',
        legalTerms: 'Términos y Condiciones',
        clickwrapAcceptTerms: 'Acepto los Términos y Condiciones.',
        clickwrapReadPrivacy: 'He leído y comprendo la Política de Privacidad.',
        clickwrapRequired: 'Obligatorio',
    },
};

const getInitialLanguage = (): Language => {
    if (typeof localStorage !== 'undefined') {
        const stored = localStorage.getItem('ascuita-lang');
        if (stored === 'en' || stored === 'es') return stored;
    }
    if (typeof navigator === 'undefined') return 'es';
    return navigator.language.startsWith('es') ? 'es' : 'en';
};

export const useLanguage = create<{
    language: Language;
    setLanguage: (language: Language) => void;
    t: (key: string) => string;
}>(set => ({
    language: getInitialLanguage(),
    setLanguage: (language: Language) => {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem('ascuita-lang', language);
        }
        set({ language });
    },
    t: (key: string) => {
        // We access the state inside the function to get the current language
        // But since this is inside the store creator, we can't easily access 'get'.
        // A common pattern with Zustand for this simple case is just exposing the dictionary
        // or a hook wrapper.
        // Let's simplify: return the dictionary object in the component instead of a t function here
        // or use a separate hook.
        return key;
    },
}));

// Helper hook to get translations
export function useTranslation() {
    const { language, setLanguage } = useLanguage();
    return {
        language,
        setLanguage,
        t: (key: keyof typeof translations['en']) => translations[language][key],
    };
}
