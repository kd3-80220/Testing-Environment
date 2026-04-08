/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
  // ****************************************** Last date modified 22/09/2025 - Atul Dewkar ***********************************************
define(['N/record', 'N/log', 'N/search', 'N/runtime'], (record, log, search, runtime) => {
   let roundingOff = false;
function beforeSubmit(context) {
    if (context.type !== context.UserEventType.CREATE &&
        context.type !== context.UserEventType.EDIT) {
        return;
    }
    const rec = context.newRecord;
    const lineCount = rec.getLineCount({ sublistId: 'item' });

    if (lineCount === 0) return;

    const lines = [];
    for (let i = 0; i < lineCount; i++) {
        const subscriptionId = rec.getSublistValue({
            sublistId: 'item',
            fieldId: 'subscription',
            line: i
        });

        const startDate = rec.getSublistValue({
            sublistId: 'item',
            fieldId: 'custcol_rm_inv_period',
            line: i
        });

        lines.push({
            index: i,
            subscriptionId: subscriptionId || '',
            startDate: startDate ? new Date(startDate) : null,
        });
    }

    // Sort by subscriptionId, then by startDate
    lines.sort((a, b) => {
        const subCompare = a.subscriptionId.toString().localeCompare(b.subscriptionId.toString());
        if (subCompare !== 0) return subCompare;

        if (!a.startDate && !b.startDate) return 0;
        if (!a.startDate) return 1; // push nulls last
        if (!b.startDate) return -1;

        return a.startDate - b.startDate;
    });

    // Set sequential line numbers
    for (let j = 0; j < lines.length; j++) {
        rec.setSublistValue({
            sublistId: 'item',
            fieldId: 'custcol_sorted_line_num',
            line: lines[j].index,
            value: j + 1
        });
    }
}    
    function getCustomerTaxRegistration(customerId) {
        try {
            const customerRecord = record.load({
                type: record.Type.CUSTOMER,
                id: customerId,
            });
            const sublistLineCount = customerRecord.getLineCount({ sublistId: 'taxregistration' });
            if (sublistLineCount > 0) {
                const taxRegId = customerRecord.getSublistValue({
                    sublistId: 'taxregistration',
                    fieldId: 'id',
                    line: 0, 
                });
                log.debug('Tax registration ID found: ', taxRegId);
                return taxRegId;
            } else {
                log.debug('No tax registration IDs found in sublist for customer ID: ', customerId);
                return "";
            }
        } catch (error) {
            log.error('Error in getFirstTaxRegistrationIdFromRecord: ', error);
            return ""; 
        }
    }

    const afterSubmit = (scriptContext) => {

        if (scriptContext.type !== scriptContext.UserEventType.CREATE && scriptContext.type !== scriptContext.UserEventType.EDIT) {
            return;
        }

        const objRecord = record.load({
            type: scriptContext.newRecord.type,
            id: scriptContext.newRecord.id
        });
        var creditMemoId = scriptContext.newRecord.id;
        var accountId = runtime.accountId.replace('_', '-'); // Get Account ID and format it properly

        var externalCreditMemoLink = 'https://' + accountId + '.app.netsuite.com/app/accounting/transactions/custcred.nl?id=' + creditMemoId + '&compid=' + runtime.accountId;

        roundingOff = objRecord.getValue({ fieldId: 'custbody_remove_round_off_pdf' });
      
        let customerId = objRecord.getValue({ fieldId: 'entity' });
        let taxRegNo = getCustomerTaxRegistration(customerId);
        var existingTaxRegNo = objRecord.getValue({ fieldId: 'entitytaxregnum' });
        
        let groupedItemData = [];
        let individualItemData = [];
        let groupedSubscriptionData = [];

        const validBundleTypes = [
            "Only bundle line",
            "Product lines without prices",
            "Product lines with prices"
        ];

        const periodMapping = {
            "Quarter": 3,
            "Half-Yearly": 6,
            "Half Yearly": 6,
            "Year": 12
        };

        const groupinCounetrValues = {
            "Monthly": 100000,
            "Quarterly": 3,
            "Semiannual": 6,
            "Annual": 12
        };

        var lineCount = objRecord.getLineCount({ sublistId: 'item' });
        var lineData = [];

        for (var i = 0; i < lineCount; i++) {
        lineData.push({
            index: i,
            sortNum: objRecord.getSublistValue({
            sublistId: 'item',
            fieldId: 'custcol_sorted_line_num',
            line: i
            })
        });
        }

        lineData.sort(function (a, b) {
        return a.sortNum - b.sortNum;
        });

        for (var j = 0; j < lineData.length; j++) {
            var i = lineData[j].index; 

            let bundleId = objRecord.getSublistValue({
                sublistId: 'item',
                fieldId: 'custcol_rm_inv_bundleid',
                line: i
            })?.trim() || "";
            let bundleType = objRecord.getSublistValue({
                sublistId: 'item',
                fieldId: 'custcol_rm_inv_bundletype',
                line: i
            })?.trim() || "";
            let periodEnd = objRecord.getSublistValue({
                sublistId: 'item',
                fieldId: 'custcol_rm_inv_periodend',
                line: i
            });
            let periodStart = objRecord.getSublistValue({
                sublistId: 'item',
                fieldId: 'custcol_rm_inv_period',
                line: i
            });
            let bundleParentName = objRecord.getSublistValue({
                sublistId: 'item',
                fieldId: 'custcol_rm_inv_bundlename',
                line: i
            });
            let quantity = objRecord.getSublistValue({
                sublistId: 'item',
                fieldId: 'quantity',
                line: i
            });
            let amount = objRecord.getSublistValue({
                sublistId: 'item',
                fieldId: 'amount',
                line: i
            });
            let vesselNameAndImoNumber = objRecord.getSublistText({
                sublistId: 'item',
                fieldId: 'custcol_rm_inv_vesselname',
                line: i
            });
            let rate = objRecord.getSublistValue({
                sublistId: 'item',
                fieldId: 'rate',
                line: i
            });
            let unit = objRecord.getSublistText({
                sublistId: 'item',
                fieldId: 'custcol_rm_inv_bundle_unit',
                line: i
            });
            let quantityType = objRecord.getSublistText({
                sublistId: 'item',
                fieldId: 'custcol_quantity_type',
                line: i
            });
            let subscription = objRecord.getSublistValue({
                sublistId: 'item',
                fieldId: 'subscription',
                line: i
            });
            let billingFrequency = objRecord.getSublistValue({
                sublistId: 'item',
                fieldId: 'custcol_billing_frequency',
                line: i
            });
            let bundleParentId = objRecord.getSublistValue({
                sublistId: 'item',
                fieldId: 'custcol_bundle_parent_id',
                line: i
            });

            let billedUnit = getFullMonthDifference(periodStart, periodEnd);
            var fractionBilledUnit = getFullMonthDifference(periodStart, periodEnd);

            let updatedFractionBilledUnitVal = "";

            let totalAmount = billedUnit * rate;
            let numberOfMonths = 1;
            if (unit === 'Quarter')
                numberOfMonths = 3;
            else if (unit === 'Half-Yearly' || unit === 'Half Yearly')
                numberOfMonths = 6;
            else if (unit === 'Year')
                numberOfMonths = 12;
            else
                numberOfMonths = 1;

            rate = rate * numberOfMonths;
            log.emergency("Rate: ", rate);

            let itemObj = {
                bundleParentName: bundleParentName,
                subscription: subscription,
                item: objRecord.getSublistText({
                    sublistId: 'item',
                    fieldId: 'item',
                    line: i
                }),
                quantity: quantity,
                rate: rate,
                amount: amount,
                description: objRecord.getSublistValue({
                    sublistId: 'item',
                    fieldId: 'custcol_rm_inv_subdescription',
                    line: i
                }),
                unit: unit,
                bundleId: bundleId,
                bundleType: bundleType,
                periodEnd: periodEnd ? new Date(periodEnd).toISOString().split('T')[0] : "",
                periodStart: periodStart ? new Date(periodStart).toISOString().split('T')[0] : "",
                vesselNameAndImoNumber: vesselNameAndImoNumber,
                billedUnit: billedUnit,
                totalAmount: totalAmount,
                fractionBilledUnit: fractionBilledUnit,
                updatedFractionBilledUnitVal: updatedFractionBilledUnitVal,
                quantityType: quantityType,
                billingFrequency: billingFrequency,
                bundleParentId: bundleParentId,
                isGrouped: 0,
                counter: 0
            };
            if (itemObj.item == "5150") {
                log.emergency('itemObj', itemObj);
            }
            if (unit !== 'Month') {
                itemObj.updatedFractionBilledUnitVal = fractionBilledUnit + "/" + numberOfMonths;
            } else if (unit === "Month") {
                itemObj.updatedFractionBilledUnitVal = fractionBilledUnit.toString();
            }

            if (validBundleTypes.includes(bundleType) && bundleId) {
                let existingGroup = groupedItemData.find(
                    item => item.bundleType === bundleType && item.bundleType !== "Only bundle line" && item.bundleId === bundleId
                );
                let existingGroup1 = groupedItemData.find(
                    item => item.bundleType === "Only bundle line" && item.bundleId === bundleId
                );

                if (existingGroup) {
                    let num = parseInt(existingGroup.fractionBilledUnit);
                    existingGroup.fractionBilledUnit = num + parseInt(fractionBilledUnit);

                    let existingEndDate = new Date(existingGroup.periodEnd);
                    let latestEnd = new Date(periodEnd);

                    if (latestEnd > existingEndDate) {
                        existingGroup.fractionBilledUnit = num + parseInt(fractionBilledUnit);
                    }

                    existingGroup.quantity = parseFloat(quantity);
                    existingGroup.amount += parseFloat(amount);
                    existingGroup.rate += parseFloat(rate);
                    existingGroup.isGrouped = 1;
                    existingGroup.counter++;
                    existingGroup.periodStart = new Date(
                        Math.min(new Date(existingGroup.periodStart).getTime(), new Date(periodStart).getTime())
                    ).toISOString().split('T')[0];
                    existingGroup.periodEnd = new Date(
                        Math.max(new Date(existingGroup.periodEnd).getTime(), new Date(periodEnd).getTime())
                    ).toISOString().split('T')[0];

                    if (billingFrequency === 'Monthly') {
                         existingGroup.child.push({
                            ...itemObj,
                            billingFrequency,
                            fractionBilledUnit: parseInt(fractionBilledUnit),
                            amount: parseFloat(amount),
                            rate: customRound(parseFloat(rate)),
                            counter: 0
                        });
                    } else {
                        let childGroup = existingGroup.child.find(
                            child => child.bundleType === bundleType && child.bundleType !== "Only bundle line" && child.bundleId === bundleId && child.billingFrequency === billingFrequency && child.counter < (groupinCounetrValues[billingFrequency] - 1)
                        );

                        if (childGroup) {
                            childGroup.fractionBilledUnit += parseInt(fractionBilledUnit);
                            childGroup.amount += parseFloat(amount);
                            childGroup.rate += parseFloat(rate);
                            childGroup.counter++;
                            childGroup.periodStart = new Date(
                                Math.min(new Date(childGroup.periodStart).getTime(), new Date(periodStart).getTime())).toISOString().split('T')[0];

                            childGroup.periodEnd = new Date(
                                Math.max(new Date(childGroup.periodEnd).getTime(), new Date(periodEnd).getTime())).toISOString().split('T')[0];
                        } else {
                            existingGroup.child.push({
                                ...itemObj,
                                billingFrequency,
                                fractionBilledUnit: parseInt(fractionBilledUnit),
                                amount: parseFloat(amount),
                                rate: customRound(parseFloat(rate)),
                                counter: 0
                            });
                        }
                    }
                } else if (existingGroup1) {
                    let num = parseInt(existingGroup1.fractionBilledUnit);

                    existingGroup1.fractionBilledUnit = num + parseInt(fractionBilledUnit);
                    let existingEndDate = new Date(existingGroup1.periodEnd);
                    let latestEnd = new Date(periodEnd); // Use the latest periodStart as reference

                     if (latestEnd > existingEndDate) {
                        existingGroup1.fractionBilledUnit = num + parseInt(fractionBilledUnit);
                    }

                    if (existingGroup1.unit !== "Month" && existingGroup1.unit !== "") {

                        let denominator = periodMapping[unit] ? periodMapping[unit] : 1;

                        if (existingGroup1.fractionBilledUnit % denominator === 0) {
                            existingGroup1.updatedFractionBilledUnitVal = (existingGroup1.fractionBilledUnit / denominator).toString();
                        } else {
                            existingGroup1.updatedFractionBilledUnitVal = `${existingGroup1.fractionBilledUnit} / ${denominator}`;
                        }
                    }
                    if (existingGroup1.unit === "Month" && existingGroup1.billingFrequency != 'Monthly') {
                        existingGroup1.updatedFractionBilledUnitVal = existingGroup1.fractionBilledUnit;
                    } else if (existingGroup1.unit == 'Month' && existingGroup1.billingFrequency == 'Monthly') {
                        existingGroup1.updatedFractionBilledUnitVal = fractionBilledUnit;
                    } else if (existingGroup1.unit == 'Half Yearly' && existingGroup1.billingFrequency == 'Monthly') {
                        existingGroup1.updatedFractionBilledUnitVal = `${existingGroup1.fractionBilledUnit} / 6`;
                    } else if (existingGroup1.unit == 'Quarter' && existingGroup1.billingFrequency == 'Monthly') {
                        existingGroup1.updatedFractionBilledUnitVal = `${existingGroup1.fractionBilledUnit} / 3`;
                    } else if (existingGroup1.unit == 'Year' && existingGroup1.billingFrequency == 'Monthly') {
                        existingGroup1.updatedFractionBilledUnitVal = `${existingGroup1.fractionBilledUnit} / 12`;
                    }
                    // existingGroup.quantity += quantity;
                    existingGroup1.quantity = parseFloat(quantity);
                    existingGroup1.amount += parseFloat(amount);
                    existingGroup1.rate += parseFloat(rate);
                    existingGroup1.isGrouped = 1;
                    existingGroup1.counter++;

                    existingGroup1.periodStart = new Date(
                        Math.min(new Date(existingGroup1.periodStart).getTime(), new Date(periodStart).getTime())).toISOString().split('T')[0];

                    existingGroup1.periodEnd = new Date(
                        Math.max(new Date(existingGroup1.periodEnd).getTime(), new Date(periodEnd).getTime())).toISOString().split('T')[0];

                    // Always push to child
                    existingGroup1.child.push({
                        ...itemObj,
                        amount
                    });
                } else {
                    let newGroup = {
                        ...itemObj,
                        child: [{
                            ...itemObj,
                            amount
                        }
                        ],
                        quantity: quantity,
                        amount: amount,
                        periodStart: periodStart ? new Date(periodStart).toISOString().split('T')[0] : "",
                        periodEnd: periodEnd ? new Date(periodEnd).toISOString().split('T')[0] : "",
                        isGrouped: 1,
                        counter: itemObj.counter++
                    };
                    groupedItemData.push(newGroup);
                }
            } else if (subscription) {
                let existingSubGroup = groupedSubscriptionData.find(
                    item => item.subscription === subscription && item.billingFrequency === billingFrequency && billingFrequency !== "Monthly" && item.counter < (groupinCounetrValues[billingFrequency] - 1));

                if (existingSubGroup) {
                     existingSubGroup.quantity = quantity;
                    let num1 = parseInt(existingSubGroup.fractionBilledUnit);

                    existingSubGroup.fractionBilledUnit = num1 + parseInt(fractionBilledUnit);
                    existingSubGroup.fractionBilledUnit = num1 + parseInt(fractionBilledUnit);

                    if (existingSubGroup.unit !== "Month" && existingSubGroup.unit !== "") {
                        let denominator = periodMapping[unit] ? periodMapping[unit] : 1;

                        if (existingSubGroup.fractionBilledUnit % denominator === 0) {
                            existingSubGroup.updatedFractionBilledUnitVal = (existingSubGroup.fractionBilledUnit / denominator).toString();
                        } else {
                           existingSubGroup.updatedFractionBilledUnitVal = `${existingSubGroup.fractionBilledUnit} / ${denominator}`;
                        }
                    }
                    if (existingSubGroup.unit === "Month" && existingSubGroup.billingFrequency != 'Monthly') {
                        existingSubGroup.updatedFractionBilledUnitVal = existingSubGroup.fractionBilledUnit;
                    } else if (existingSubGroup.unit == 'Month' && existingSubGroup.billingFrequency == 'Monthly') {
                        existingSubGroup.updatedFractionBilledUnitVal = fractionBilledUnit;
                    } else if (existingSubGroup.unit == 'Half Yearly' && existingSubGroup.billingFrequency == 'Monthly') {
                        existingSubGroup.updatedFractionBilledUnitVal = `${existingSubGroup.fractionBilledUnit} / 6`;
                    } else if (existingSubGroup.unit == 'Quarter' && existingSubGroup.billingFrequency == 'Monthly') {
                        existingSubGroup.updatedFractionBilledUnitVal = `${existingSubGroup.fractionBilledUnit} / 3`;
                    } else if (existingSubGroup.unit == 'Year' && existingSubGroup.billingFrequency == 'Monthly') {
                        existingSubGroup.updatedFractionBilledUnitVal = `${existingSubGroup.fractionBilledUnit} / 12`;
                    }

                    existingSubGroup.quantity = parseFloat(quantity);
                    existingSubGroup.amount += parseFloat(amount);
                    existingSubGroup.rate += parseFloat(rate);
                    existingSubGroup.isGrouped = 1,
                        existingSubGroup.counter++;
                    existingSubGroup.periodStart = new Date(
                        Math.min(new Date(existingSubGroup.periodStart).getTime(), new Date(periodStart).getTime())).toISOString().split('T')[0];

                    existingSubGroup.periodEnd = new Date(
                        Math.max(new Date(existingSubGroup.periodEnd).getTime(), new Date(periodEnd).getTime())).toISOString().split('T')[0];

                } else {
                    let newSubGroup = {
                        bundleType: bundleType,
                        bundleParentName: objRecord.getSublistValue({
                            sublistId: 'item',
                            fieldId: 'custcol_rm_inv_subdescription',
                            line: i
                        }),
                        item: objRecord.getSublistText({
                            sublistId: 'item',
                            fieldId: 'item',
                            line: i
                        }),
                        subscription: subscription,
                        quantity: quantity,
                        amount: amount,
                        rate: rate,
                        unit: unit,
                        periodStart: periodStart ? new Date(periodStart).toISOString().split('T')[0] : "",
                        periodEnd: periodEnd ? new Date(periodEnd).toISOString().split('T')[0] : "",
                        vesselNameAndImoNumber: vesselNameAndImoNumber,
                        billedUnit: billedUnit,
                        totalAmount: totalAmount,
                        description: objRecord.getSublistValue({
                            sublistId: 'item',
                            fieldId: 'custcol_rm_inv_subdescription',
                            line: i
                        }),
                        fractionBilledUnit: fractionBilledUnit,
                        updatedFractionBilledUnitVal: "",
                        quantityType: quantityType,
                        bundleParentId: bundleParentId,
                        billingFrequency: billingFrequency,
                        isGrouped: 0,
                        counter: 0

                    };
                    if (newSubGroup.unit !== "Month" && newSubGroup.unit !== "") {
                        let denominator = periodMapping[unit] ? periodMapping[unit] : 1;

                        if (newSubGroup.fractionBilledUnit % denominator === 0) {
                            newSubGroup.updatedFractionBilledUnitVal = (newSubGroup.fractionBilledUnit / denominator).toString();
                        } else {
                            newSubGroup.updatedFractionBilledUnitVal = `${newSubGroup.fractionBilledUnit} / ${denominator}`;
                        }
                    }
                    if (newSubGroup.unit === "Month" && newSubGroup.billingFrequency != 'Monthly') {
                        newSubGroup.updatedFractionBilledUnitVal = newSubGroup.fractionBilledUnit;
                    } else if (newSubGroup.unit == 'Month' && newSubGroup.billingFrequency == 'Monthly') {
                        newSubGroup.updatedFractionBilledUnitVal = fractionBilledUnit;
                    } else if (newSubGroup.unit == 'Half Yearly' && newSubGroup.billingFrequency == 'Monthly') {
                        newSubGroup.updatedFractionBilledUnitVal = `${newSubGroup.fractionBilledUnit} / 6`;
                    } else if (newSubGroup.unit == 'Quarter' && newSubGroup.billingFrequency == 'Monthly') {
                        newSubGroup.updatedFractionBilledUnitVal = `${newSubGroup.fractionBilledUnit} / 3`;
                    } else if (newSubGroup.unit == 'Year' && newSubGroup.billingFrequency == 'Monthly') {
                        newSubGroup.updatedFractionBilledUnitVal = `${newSubGroup.fractionBilledUnit} / 12`;
                    }

                    groupedSubscriptionData.push(newSubGroup);
                }
            } else {
                individualItemData.push(itemObj);
            }
        }
        const mergedItemData = [...groupedItemData, ...individualItemData, ...groupedSubscriptionData];

        function customRound(value) {
            let numValue = parseFloat(value);
            let integerPart = Math.floor(value);
            let decimalPart = parseFloat((numValue - integerPart).toFixed(6));

            if ((decimalPart >= 0.010000 && decimalPart <= 0.300000) && !roundingOff) {
                return integerPart;
            } else if ((decimalPart >= 0.700000 && decimalPart <= 0.999999) && !roundingOff) {
                return integerPart + 1;
            } else if ((decimalPart >= 0.310000 && decimalPart <= 0.699999) && !roundingOff){
                return parseFloat(integerPart + 0.5);
            } else {
                //log.emergency("Retrun Values: ",value);
                return value;
            }
        }

        function getFullMonthDifference(startDate, endDate) {
            startDate = startDate ? new Date(startDate).toISOString().split('T')[0] : "";
            endDate = endDate ? new Date(endDate).toISOString().split('T')[0] : "";

            log.emergency('Function Start Date: ' + startDate, 'Function End Date: ' + endDate);

            function extractDateParts(dateString) {
                let dateOnly = dateString.substring(0, 10); 
                let [year, month, day] = dateOnly.split('-').map(Number); 
                return { year, month, day };
            }

            function constructDate(year, month, day) {
                return new Date(year, month - 1, day);
            }

            function getTotalDaysInMonth(year, month) {
                return new Date(year, month, 0).getDate(); 
            }

            let startParts = extractDateParts(startDate.toString());
            let endParts = extractDateParts(endDate.toString());

            log.error("Start Parts", JSON.stringify(startParts));
            log.error("End Parts", JSON.stringify(endParts));

            if (startParts.year === endParts.year && startParts.month === endParts.month) {
                let daysInMonth = getTotalDaysInMonth(startParts.year, startParts.month);
                let fraction = ((endParts.day - startParts.day + 1) / daysInMonth).toFixed(6);
                log.error("Same Month Fraction", fraction);
                return parseFloat(fraction);
            }

            let fullMonths = 0;
            let current = constructDate(startParts.year, startParts.month, 1); // Start at first day of start month

            while (current.getFullYear() < endParts.year || (current.getFullYear() === endParts.year && current.getMonth() < endParts.month - 1)) {
                fullMonths++;
                current.setMonth(current.getMonth() + 1); // Move to next month
            }

            log.error("Full Months", fullMonths);
            let startMonthDays = getTotalDaysInMonth(startParts.year, startParts.month);
            let startFraction = ((startMonthDays - startParts.day + 1) / startMonthDays).toFixed(6);
            log.error("Start Fraction", startFraction);

            let endMonthDays = getTotalDaysInMonth(endParts.year, endParts.month);
            let endFraction = (endParts.day / endMonthDays).toFixed(6);
            log.error("End Fraction", endFraction);

            let totalMonths = (fullMonths + parseFloat(startFraction) + parseFloat(endFraction) - 1).toFixed(6); // Adjust overcounting
            log.error("Total Months Before Max", totalMonths);

            totalMonths = Math.max(totalMonths, 0).toFixed(6);
            log.emergency("Total Months Final", totalMonths);

            // Return integer if .000000, else return float
            return totalMonths % 1 === 0 ? Math.floor(totalMonths) : parseFloat(totalMonths);
        }

        let subtotal = 0;
        for (let item of mergedItemData) {

            let updatedStartDate = item.periodStart;
            let updatedEndDate = item.periodEnd;
            let updatedDateDiff = customRound(getFullMonthDifference(updatedStartDate, updatedEndDate));

            let roundedUpdatedFractionBilledUnit = parseFloat((Math.floor(updatedDateDiff * 100) / 100).toFixed(2)).toString();
            if (item.isGrouped === 1) {
                if (item.item == "5150") {
                    log.emergency('updatedDateDiff:', updatedDateDiff);
                    log.emergency('roundedUpdatedFractionBilledUnit:', roundedUpdatedFractionBilledUnit);
                }
                let denominator = periodMapping[item.unit] ? periodMapping[item.unit] : 1;
                if (item.unit !== "Month" && item.unit !== "") {

                    let denominator = periodMapping[item.unit] ? periodMapping[item.unit] : 1;

                    if (updatedDateDiff % denominator === 0) {
                        item.updatedFractionBilledUnitVal = (roundedUpdatedFractionBilledUnit / denominator).toString();
                        item.rate = parseFloat(item.rate) / updatedDateDiff; //Math.round(parseInt(item.rate)/updatedDateDiff);
                        item.amount = customRound(parseFloat(item.amount));
                    } else {
                        item.updatedFractionBilledUnitVal = `${roundedUpdatedFractionBilledUnit} / ${denominator}`;
                        item.rate = parseFloat(item.rate) / updatedDateDiff; //Math.round(parseInt(item.rate)/updatedDateDiff);
                        item.amount = customRound(parseFloat(item.amount));
                    }
                } else if (item.unit === "Month" && item.unit !== "" && item.quantityType !== "Day" && item.quantityType !== "Megaton") {

                    item.updatedFractionBilledUnitVal = roundedUpdatedFractionBilledUnit;
                    item.rate = parseFloat(item.rate) / updatedDateDiff; // Math.round(parseInt(item.rate)/updatedDateDiff);
                    item.amount = customRound(parseFloat(item.amount));
                }
                if (item.unit !== "") {
                    item.rate = customRound(item.rate);
                }
                if (item.quantityType === "Day" || item.quantityType === "Megaton") {
                    item.updatedFractionBilledUnitVal = "1";
                    item.unit = item.quantityType;
                }

                subtotal += parseFloat(item.amount);
                item.updatedFractionBilledUnitVal = isNaN(roundedUpdatedFractionBilledUnit) ? "" : item.updatedFractionBilledUnitVal;


                if (Array.isArray(item.child)) {
                    item.child.forEach(child => {
                        let childUpdatedStartDate = child.periodStart;
                        let childUpdatedEndDate = child.periodEnd;
                        let childUpdatedDateDiff = customRound(getFullMonthDifference(childUpdatedStartDate, childUpdatedEndDate));

                        let roundedChildUpdatedFractionBilledUnit = parseFloat((Math.floor(childUpdatedDateDiff * 100) / 100).toFixed(2)).toString();

                        let childDenominator = periodMapping[child.unit] ? periodMapping[child.unit] : 1;

                        if (child.unit !== "Month" && child.unit !== "") {
                            if (childUpdatedDateDiff % childDenominator === 0) {
                                child.updatedFractionBilledUnitVal = (roundedChildUpdatedFractionBilledUnit / childDenominator).toString();
                                child.rate = parseFloat(child.rate) / childUpdatedDateDiff;
                                child.amount = customRound(parseFloat(child.amount));
                            } else {
                                child.updatedFractionBilledUnitVal = `${roundedChildUpdatedFractionBilledUnit} / ${childDenominator}`;
                                child.rate = parseFloat(child.rate) / childUpdatedDateDiff;
                                child.amount = customRound(parseFloat(child.amount));
                            }
                        } else if (child.unit === "Month" && child.unit !== "" && child.quantityType !== "Day" && child.quantityType !== "Megaton") {
                            child.updatedFractionBilledUnitVal = roundedChildUpdatedFractionBilledUnit;
                            child.rate = parseFloat(child.rate) / childUpdatedDateDiff;
                            child.amount = customRound(parseFloat(child.amount));
                        }

                        if (child.unit !== "") {
                            child.rate = customRound(child.rate);
                        }

                        if (child.quantityType === "Day" || child.quantityType === "Megaton") {
                            child.unit = child.quantityType;
                            child.updatedFractionBilledUnitVal = "1";
                            child.rate = parseFloat(child.rate);
                            child.amount = customRound(parseFloat(child.amount));
                        }

                        child.updatedFractionBilledUnitVal = isNaN(roundedChildUpdatedFractionBilledUnit) ? "" : child.updatedFractionBilledUnitVal;
                    });
                }
            } else {
                if (item.unit !== "Month" && item.unit !== "") {
                    let denominator = periodMapping[item.unit] ? periodMapping[item.unit] : 1;

                    if (updatedDateDiff % denominator === 0) {
                        item.updatedFractionBilledUnitVal = (roundedUpdatedFractionBilledUnit / denominator).toString();
                        item.rate = parseFloat(item.rate) / updatedDateDiff; //Math.round(parseInt(item.rate)/updatedDateDiff);
                        item.amount = customRound(parseFloat(item.amount));
                    } else {
                        item.updatedFractionBilledUnitVal = `${roundedUpdatedFractionBilledUnit} / ${denominator}`;
                        item.rate = parseFloat(item.rate) / updatedDateDiff; //Math.round(parseInt(item.rate)/updatedDateDiff);
                        item.amount = customRound(parseFloat(item.amount));
                    }
                } else if (item.unit === "Month" && item.unit != "" && item.quantityType !== "Day" && item.quantityType !== "Megaton") {
                    if (item.item == '5620') {
                        log.emergency('updatedDateDiff: ', updatedDateDiff);
                        log.emergency('roundedUpdatedFractionBilledUnit: ', roundedUpdatedFractionBilledUnit);
                    }
                    item.updatedFractionBilledUnitVal = roundedUpdatedFractionBilledUnit;
                    item.rate = parseFloat(item.rate) / updatedDateDiff; // Math.round(parseInt(item.rate)/updatedDateDiff);
                    item.amount = customRound(parseFloat(item.amount));

                }
                //item.rate=customRound(parseFloat(item.rate));
                item.amount = customRound(parseFloat(item.amount));
                if (item.unit !== "") {
                    item.rate = customRound(item.rate);
                }
                if (item.quantityType === "Day" || item.quantityType === "Megaton") {
                    item.updatedFractionBilledUnitVal = "1";
                    item.unit = item.quantityType;
                }

                subtotal += parseFloat(item.amount);

                if (typeof item.updatedFractionBilledUnitVal === "string" && item.updatedFractionBilledUnitVal.indexOf("/") !== -1) {
                    var fractionParts = item.updatedFractionBilledUnitVal.split("/");
                    var numerator = parseFloat(fractionParts[0]);
                    var denominator = parseInt(fractionParts[1], 10);

                    if (!isNaN(numerator) && !isNaN(denominator)) {
                        numerator = numerator % 1 !== 0 ? parseFloat(numerator.toFixed(2)) : numerator;
                        item.updatedFractionBilledUnitVal = numerator + "/" + denominator;
                    }
                } else if (typeof item.updatedFractionBilledUnitVal === "number" && item.updatedFractionBilledUnitVal % 1 !== 0) {
                    item.updatedFractionBilledUnitVal = parseFloat(item.updatedFractionBilledUnitVal.toFixed(2));
                }
                item.updatedFractionBilledUnitVal = isNaN(roundedUpdatedFractionBilledUnit) ? "" : item.updatedFractionBilledUnitVal;
            }
        }
        let taxTotal = objRecord.getValue({ fieldId: 'taxtotal' }) || 0;
        log.emergency('taxTotal',taxTotal);

        let totalAmount = taxTotal + subtotal;

        /* New Change Proration  */
        
        let finalTotalAmount = customRound(totalAmount);  //New function (These values needs to be sent back on variable summaryData)
        let finalSubtotalAmount = customRound(subtotal);   //New function (These values needs to be sent back on variable summaryData)

        log.debug("Final Amount", finalTotalAmount);

        /* New Change Proration End*/


        let summaryData = {
            subtotal: finalSubtotalAmount, // subtotal,
            totalAmount: finalTotalAmount // totalAmount
        };

        let summaryJSON = JSON.stringify(summaryData);



        const mergedJsonData = JSON.stringify(mergedItemData);
        
        objRecord.setValue({
            fieldId: 'custbody_gmbh_invoice_json_data',
            value: mergedJsonData
        });

        if (!existingTaxRegNo && taxRegNo) {
            objRecord.setValue({
                fieldId: 'entitytaxregnum',
                value: taxRegNo
            });
        }

        objRecord.setValue({
            fieldId: 'custbody_subtotal_and_total',
            value: summaryJSON
        });
      
        /* In below field we are storing Credit memo link though it as id custbody_invoice_link*/
        objRecord.setValue({
            fieldId: 'custbody_invoice_link',
            value: externalCreditMemoLink
        });

        log.emergency('total',objRecord.getValue('total'));

        var recordId = objRecord.save({
            enableSourcing: true,
            ignoreMandatoryFields: true
        })

        log.debug({
            title: 'Merged Item Data',
            details: mergedJsonData
        });
    };

    function applyProration(totalAmountForProration) {
    
    let integerPart = Math.floor(totalAmountForProration);
    let decimalPart = Math.floor((totalAmountForProration - integerPart) * 100); 

    log.debug('Initial decimalPart', decimalPart);

    
    if (decimalPart >= 31 && decimalPart <= 69) {
        decimalPart = 50;
        // log.debug('Adjusted decimalPart', decimalPart);
    }

    let finalAmount = parseFloat(integerPart + "." + decimalPart);

    log.debug("Final Prorated Amount", finalAmount);

    return finalAmount;
    }

    return {
        beforeSubmit: beforeSubmit,
        afterSubmit: afterSubmit
    };
});