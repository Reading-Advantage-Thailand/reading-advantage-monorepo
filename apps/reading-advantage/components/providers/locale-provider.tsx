import { ReactNode } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { LayoutId, namespacesFor, selectMessages } from '@/i18n/namespaces';
import { NamespaceMessages } from './namespace-messages';

type LocaleProviderProps = {
    locale: string;
    /** The layout that renders this provider. The default is the root layout. */
    layout?: LayoutId;
    children: ReactNode;
};

/**
 * Supplies the translations of one layout to client controls.
 * The root layout sends its own selection. A nested layout sends only its additions to the inherited messages.
 * @param props The route locale, the layout id and the page content.
 * @returns The localized page provider.
 * @throws When the layout id is unknown. The message names the id and the valid ids.
 */
export async function LocaleProvider({ locale, layout = 'root', children }: LocaleProviderProps) {
    const messages = selectMessages(await getMessages({ locale }), namespacesFor(layout));
    if (layout !== 'root') return <NamespaceMessages messages={messages}>{children}</NamespaceMessages>;
    return (
        <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Bangkok">
            {children}
        </NextIntlClientProvider>
    );
}
