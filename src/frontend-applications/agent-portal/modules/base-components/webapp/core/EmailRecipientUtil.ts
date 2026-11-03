/**
 * Copyright (C) 2006-2026 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import addrparser from 'address-rfc2822';

export class EmailRecipientUtil {

    public static splitEmailString(emailString: string): string[] {
        if (typeof emailString !== 'string') {
            return [];
        }
        // eslint-disable-next-line max-len
        return (
            emailString.match(/([a-zA-Z]+,\s*[a-zA-Z]+\s*<[^>]+>|"[^"]+"\s*<[^>]+>|\[[^\]]*\][^<]*<[^>]+>|[a-zA-Z ]+\s*<[^>]+>|[\w.-]+@[\w.-]+\.[a-zA-Z]+)/g) || []
        ).map((e) => e.trim());
    }

    public static getEmailParts(email: string): { name: string, email: string } {
        if (typeof email !== 'string') {
            return { name: undefined, email };
        }

        const trimmed = email.trim();
        try {
            const parseResult = addrparser.parse(trimmed);
            if (parseResult?.[0]) {
                return { name: parseResult[0].phrase || undefined, email: parseResult[0].address };
            }
        } catch (error) {

            // match display name and email part enclosed in < >
            const match = trimmed.match(/^(.*?)\s*<+?([^>]+)>+?$/);
            if (match?.[1]) {
                // remove any existing leading or trailing quotes to normalize the string
                const name = match[1].trim().replace(/^"+|"+$/g, '');
                return { name, email: match[2].trim() };
            }
        }
        return { name: undefined, email: trimmed };
    }

    public static parseAddresses(value: string): { name: string, email: string }[] {
        const emailAddresses: { name: string, email: string }[] = [];
        try {
            const parseResult = addrparser.parse(value);
            parseResult.forEach((address) => {
                emailAddresses.push({ name: address.phrase || undefined, email: address.address });
            });
        } catch (error) {
            const emails = EmailRecipientUtil.splitEmailString(value);
            emails.forEach((mail) => {
                if (mail) {
                    emailAddresses.push(EmailRecipientUtil.getEmailParts(mail));
                }
            });
        }
        return emailAddresses.filter((e) => e?.email);
    }

    public static parseAddressesAsStrings(value: string): string[] {
        return EmailRecipientUtil.parseAddresses(value).map((m) => {
            if (m.name && m.name !== m.email) {
                return `"${m.name}" <${m.email}>`;
            }
            return m.email;
        });
    }

}
