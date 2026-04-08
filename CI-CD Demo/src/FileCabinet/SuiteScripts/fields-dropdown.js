/**
 * @NApiVersion 2.x
 * @NScriptType ClientScript
 */

define(['N/currentRecord'], function (currentRecord) {

    function hideFieldOnChangesOnLoad(context){
        var record = currentRecord.get();
        var paymentFileFormat = record.getText({fieldId:"custpage_2663_entity_file_format"});
        var fieldAccountNumber = record.getField({fieldId:"custpage_eft_custrecord_2663_entity_acct_no"});
        var fieldAccountNumberText = record.getText({fieldId:"custpage_eft_custrecord_2663_entity_acct_no"});
        console.log(paymentFileFormat);
        if(paymentFileFormat === "UAE HSBC ISO 20022 International") {
            if(fieldAccountNumber){
                if(fieldAccountNumberText.length === 0){
                record.setText({fieldId:'custpage_eft_custrecord_2663_entity_acct_iban_other', text: 'IBAN'})
                fieldAccountNumber.isDisplay = false
                fieldAccountNumber.isMandatory = false
                }
                else {
                record.setText({fieldId:'custpage_eft_custrecord_2663_entity_acct_iban_other', text: 'Other Bank Account Number'})
                fieldAccountNumber.isDisplay = true
                fieldAccountNumber.isMandatory = true
                }
            }
        }
    }    

   function hideFieldOnChanges(context) {
      var currentRecord = context.currentRecord;
      var paymentFileFormat = currentRecord.getText({fieldId:"custpage_2663_entity_file_format"});
        var fieldId = context.fieldId;
        var fieldidname = currentRecord.getText({
            fieldId: 'custpage_eft_custrecord_2663_entity_acct_iban_other'
        });

        var firstSelectionIban = currentRecord.getField({
            fieldId: 'custpage_eft_custrecord_2663_entity_iban'
        });
    
        var secondSelectionOthr = currentRecord.getField({
            fieldId: 'custpage_eft_custrecord_2663_entity_acct_no'
        });

        console.log(firstSelectionIban + secondSelectionOthr + fieldidname + context + paymentFileFormat);
        if(paymentFileFormat === "UAE HSBC ISO 20022 International") {
            if (fieldidname === "IBAN") {
                if (secondSelectionOthr) {
                    secondSelectionOthr.isDisplay = false;
                    secondSelectionOthr.isMandatory = false;
                    firstSelectionIban.isDisplay = true;
                    firstSelectionIban.isMandatory = true;
                }
            }
            else {
                if(fieldidname === "Other Bank Account Number") {
                if (firstSelectionIban) {
                    firstSelectionIban.isDisplay = false;
                    firstSelectionIban.isMandatory = false;
                    secondSelectionOthr.isDisplay = true;
                    secondSelectionOthr.isMandatory = true;
                }
            }
            }
        }
    }

    return {
      pageInit: hideFieldOnChangesOnLoad,
      fieldChanged: hideFieldOnChanges
    }
});