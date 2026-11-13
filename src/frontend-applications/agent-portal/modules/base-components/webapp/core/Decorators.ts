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
            if (originalMethod.constructor.name === 'AsyncFunction') {
                descriptor.value = async function (...args: any[]): Promise<any> {
                    const { shouldLog, timeKey } = prepareLogging(performanceKey, methodName, args, target);

                    const result = await originalMethod.apply(this, args);

                    if (shouldLog) {
                        console.timeEnd(timeKey);
                        console.groupEnd();
                    }

                    return result;
                };
            } else {
                descriptor.value = function (...args: any[]): any {
                    const { shouldLog, timeKey } = prepareLogging(performanceKey, methodName, args, target);

                    const result = originalMethod.apply(this, args);

                    if (shouldLog) {
                        console.timeEnd(timeKey);
                        console.groupEnd();
                    }

                    return result;
                };
            }

        }
        return descriptor;
    };
}

function prepareLogging(
    performanceKey: string, methodName: string, args: any[], target: any
): { shouldLog: boolean, timeKey: string } {
    const logPerformance = window.localStorage.getItem(`performance-${performanceKey}`);
    const shouldLog = isBooleanTrue(logPerformance);

    const timeKey = `(${Date.now() + Date.now()}) Execution Time for Method ${methodName} called with arguments: ${stringifyJSON(args)}`;
    if (shouldLog) {
        console.groupCollapsed(`Performance (${performanceKey}): ${target.name}.${methodName}(...)`);
        console.time(timeKey);
    }
    return { shouldLog, timeKey };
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
