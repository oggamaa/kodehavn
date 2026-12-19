// SPDX-License-Identifier: Apache-2.0
import { PreferenceSchema } from '@theia/core/lib/common/preferences';

export const ONBOARDING_DONE = 'kodehavn.onboarding.completed';

export const onboardingPreferences: PreferenceSchema = {
    properties: {
        [ONBOARDING_DONE]: {
            type: 'boolean',
            default: false,
            description: 'Whether the introduction has been shown. Turn it off to see the tour again at the next start.'
        }
    }
};
