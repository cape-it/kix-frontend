/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

// eslint-disable-next-line max-lines-per-function
export function MessureExecutionPerformance(performanceKey: string) {

    return (target: any, methodName: string, descriptor: PropertyDescriptor): PropertyDescriptor => {
        const originalMethod = descriptor.value; // Save the original method

        if (typeof window !== 'undefined') {
            descriptor.value = async function (...args: any[]): Promise<any> {
                const logPerformance = window.localStorage.getItem(`performance-${performanceKey}`);
                const shouldLog = isBooleanTrue(logPerformance);

                const timeKey = `(${Date.now() + Date.now()}) Execution Time for Method ${methodName} called with arguments: ${stringifyJSON(args)}`;
                if (shouldLog) {
                    console.groupCollapsed(`Performance (${performanceKey}): ${target.name}.${methodName}(...)`);
                    console.time(timeKey);
                }

                let result;
                if (originalMethod.constructor.name === 'AsyncFunction') {
                    result = await originalMethod.apply(this, args);
                } else {
                    result = originalMethod.apply(this, args);
                }

                if (shouldLog) {
                    console.groupEnd();
                    console.timeEnd(timeKey);
                }

                return result;
            };

        }
        return descriptor;
    };

}

function isBooleanTrue(value?: string | number | boolean): boolean {
    let result = false;

    if (typeof value === 'string') {
        result = value && value !== '0' && value !== 'false';
    } else if (typeof value === 'number') {
        result = Boolean(value);
    } else if (typeof value === 'boolean') {
        result = value;
    }

    return result;
}

function stringifyJSON(json: any): string {
    try {
        const replacerFunc = (): (key: string, value: any) => string => {
            const visited = new WeakSet();
            return (key: string, value: any): string => {
                if (typeof value === 'object' && value !== null) {
                    if (visited.has(value)) {
                        return;
                    }
                    visited.add(value);
                }
                return value;
            };
        };
        json = JSON.stringify(json, replacerFunc(), 4);
    } catch (e) {
        console.error(e);
        json = '';
    }

    return json;
}
