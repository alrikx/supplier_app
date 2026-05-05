sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator"
], function (Controller, Filter, FilterOperator) {
  "use strict";

  return Controller.extend("sap.suppliereval.ui.controller.Main", {

    onInit: function () {
      // Nothing to init for the list page
    },

    // -----------------------------------------------------------------------
    // Search
    // -----------------------------------------------------------------------
    onSearch: function () {
      this._applyFilters();
    },

    onSearchLive: function () {
      this._applyFilters();
    },

    onClear: function () {
      this.byId("supplierSearch").setValue("");
      this.byId("materialInput").setValue("");
      this._applyFilters();
    },

    _applyFilters: function () {
      var sSupplier = this.byId("supplierSearch").getValue().trim();
      var sMaterial = this.byId("materialInput").getValue().trim();

      var aFilters = [];
      if (sSupplier) {
        aFilters.push(new Filter({
          filters: [
            new Filter("SupplierID",   FilterOperator.Contains, sSupplier),
            new Filter("SupplierName", FilterOperator.Contains, sSupplier)
          ],
          and: false
        }));
      }
      if (sMaterial) {
        aFilters.push(new Filter("MaterialID", FilterOperator.Contains, sMaterial));
      }

      var oTable  = this.byId("supplierTable");
      var oBinding = oTable.getBinding("items");
      oBinding.filter(aFilters.length ? new Filter({ filters: aFilters, and: true }) : []);

      // Show no-results strip if list is empty after filter
      oBinding.attachChange(this._handleFilterChange.bind(this));
      this._handleFilterChange();
    },

    _handleFilterChange: function () {
      var oTable   = this.byId("supplierTable");
      var oBinding = oTable.getBinding("items");
      var oStrip   = this.byId("noResultsStrip");
      if (oBinding) {
        var bEmpty = oBinding.getLength() === 0;
        oStrip.setVisible(bEmpty);
      }
    },

    // -----------------------------------------------------------------------
    // Navigation to Detail
    // -----------------------------------------------------------------------
    onSupplierPress: function (oEvent) {
      var oItem    = oEvent.getSource();
      var oContext = oItem.getBindingContext();
      var oData    = oContext.getObject();

      this.getOwnerComponent().getRouter().navTo("detail", {
        supplierID: encodeURIComponent(oData.SupplierID),
        materialID: encodeURIComponent(oData.MaterialID)
      });
    },

    // -----------------------------------------------------------------------
    // Formatters
    // -----------------------------------------------------------------------
    formatRatingState: function (sRating) {
      switch (sRating) {
        case "Recommended":     return "Success";
        case "Caution":         return "Warning";
        case "Not Recommended": return "Error";
        default:                return "None";
      }
    },

    formatRatingIcon: function (sRating) {
      switch (sRating) {
        case "Recommended":     return "sap-icon://accept";
        case "Caution":         return "sap-icon://warning";
        case "Not Recommended": return "sap-icon://decline";
        default:                return "sap-icon://question-mark";
      }
    }

  });
});
