// SPDX-License-Identifier: Apache-2.0

export interface OnboardingStep {
    title: string;
    text: string;
    /** Extra lines, shown as a list. */
    points?: string[];
    /** Element the step points at. Without one, or if it is not visible, the card is centred. */
    target?: string;
    actions?: { label: string, command: string }[];
}

export const onboardingSteps: OnboardingStep[] = [
    {
        title: 'Welcome to Kodehavn',
        text: 'Kodehavn is a code editor with an AI that works in your project. This short tour shows where everything is.'
    },
    {
        title: 'Workspaces keep projects together',
        text: 'A workspace has a name and one or more project folders. When you open it again, your files are open where you left them.',
        points: ['Click here to switch workspaces or create a new one.'],
        target: '#theia-statusBar .element:has(.codicon-folder-library)'
    },
    {
        title: 'Your files',
        text: 'The explorer lists every file in the workspace. Click a file to open it.',
        points: ['Ctrl+P (⌘P on a Mac) finds a file by name.'],
        target: '#shell-tab-explorer-view-container'
    },
    {
        title: 'Code with the AI',
        text: 'Open the chat, describe what you need and pick who answers by typing @ and a name.',
        points: [
            '@Coder changes code. In Edit Mode you review every change before it is applied.',
            'In Agent Mode, Coder writes to your files directly. Use it on code you have committed.',
            '@Universal answers general questions.'
        ],
        target: '#shell-tab-chat-view-widget'
    },
    {
        title: 'Git and GitHub',
        text: 'Source control shows what changed. Write a message, commit, then push to GitHub.',
        target: '#shell-tab-scm-view-container'
    },
    {
        title: 'Every command in one place',
        text: 'Press F1 and type what you want to do. Everything Kodehavn can do is listed there.'
    },
    {
        title: 'You are ready',
        text: 'Connect an AI first, then create a workspace. You can repeat this tour from the Help menu.',
        actions: [
            { label: 'Connect an AI', command: 'ai-chat-ui.show-settings' },
            { label: 'Create a Workspace', command: 'kodehavn.workspace.new' }
        ]
    }
];
