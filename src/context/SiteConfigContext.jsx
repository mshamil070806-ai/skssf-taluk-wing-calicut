import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest, assetUrl } from '../lib/api';

const DEFAULT_LOGO = assetUrl('/images/logo.jpg');

const SiteConfigContext = createContext({
  siteLogoUrl: DEFAULT_LOGO,
  districtName: 'SKSSF TWALABA WING CALICUT',
  districtNameMl: 'SKSSF ത്വലബ വിംഗ് കാലിക്കറ്റ്',
  refreshSiteConfig: () => {},
});

export function SiteConfigProvider({ children }) {
  const [siteConfig, setSiteConfig] = useState({
    siteLogoUrl: DEFAULT_LOGO,
    districtName: 'SKSSF TWALABA WING CALICUT',
    districtNameMl: 'SKSSF ത്വലബ വിംഗ് കാലിക്കറ്റ്',
  });

  const refreshSiteConfig = useCallback(async () => {
    try {
      const data = await apiRequest('/api/public/site-config');
      const logo = assetUrl(data.siteLogoUrl || '/images/logo.jpg');
      const customName =
        data.districtName && data.districtName !== 'District Committee'
          ? data.districtName
          : 'SKSSF TWALABA WING CALICUT';
      const customNameMl =
        data.districtNameMl && data.districtNameMl !== 'ജില്ലാ സമിതി'
          ? data.districtNameMl
          : 'SKSSF ത്വലബ വിംഗ് കാലിക്കറ്റ്';
      setSiteConfig({
        siteLogoUrl: logo,
        districtName: customName,
        districtNameMl: customNameMl,
        currentCycleMonth: data.currentCycleMonth || '',
      });
      const iconLink = document.querySelector("link[rel='icon']");
      if (iconLink) iconLink.setAttribute('href', logo);
    } catch {
      // keep default logo fallback
    }
  }, []);

  useEffect(() => {
    refreshSiteConfig();
  }, [refreshSiteConfig]);

  return (
    <SiteConfigContext.Provider value={{ ...siteConfig, refreshSiteConfig }}>
      {children}
    </SiteConfigContext.Provider>
  );
}

export function useSiteConfig() {
  return useContext(SiteConfigContext);
}
