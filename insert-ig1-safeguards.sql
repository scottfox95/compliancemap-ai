-- Insert IG1 (Essential) CIS v8 Safeguards
-- Run this in Supabase SQL Editor

INSERT INTO public.cis_safeguards (control_id, control_name, safeguard_id, safeguard_name, requirement, implementation_group) VALUES 

-- CIS Control 1: Inventory and Control of Enterprise Assets
('cis1', 'Inventory and Control of Enterprise Assets', '1.1', 'Establish and Maintain Detailed Enterprise Asset Inventory', 'Establish and maintain an accurate, detailed, and up-to-date inventory of all enterprise assets with the potential to store or process data, to include: end-user devices (including portable and mobile), network devices, non-computing/IoT devices, and servers. Ensure the inventory records the network address (if static), hardware address, machine name, enterprise asset owner, department for each asset, and whether the asset has been approved to connect to the network.', 1),

('cis1', 'Inventory and Control of Enterprise Assets', '1.2', 'Address Unauthorized Assets', 'Ensure that a process exists to address unauthorized assets on a weekly basis. The enterprise may choose to remove the asset from the network, deny the asset from connecting remotely to the network, or quarantine the asset.', 1),

-- CIS Control 2: Inventory and Control of Software Assets  
('cis2', 'Inventory and Control of Software Assets', '2.1', 'Establish and Maintain a Software Inventory', 'Establish and maintain a detailed inventory of all licensed software installed on enterprise assets. The software inventory must document the title, publisher, initial install/use date, and business purpose for each entry; where appropriate, include the Uniform Resource Locator (URL), app store(s), version(s), deployment mechanism, and decommission date.', 1),

('cis2', 'Inventory and Control of Software Assets', '2.2', 'Ensure Authorized Software is Currently Supported', 'Ensure that only currently supported software is designated as authorized in the software inventory for enterprise assets. If software is unsupported, yet necessary for the fulfillment of the enterprise''s mission, document an exception detailing mitigating controls and residual risk acceptance.', 1),

('cis2', 'Inventory and Control of Software Assets', '2.3', 'Address Unauthorized Software', 'Ensure that unauthorized software is either removed from use on enterprise assets or receives a documented exception. Review monthly, or more frequently.', 1),

-- CIS Control 3: Data Protection
('cis3', 'Data Protection', '3.1', 'Establish and Maintain a Data Management Process', 'Establish and maintain a data management process. In the process, address data sensitivity, data owner, handling of data, data retention limits, and disposal requirements, based on sensitivity and retention standards for the enterprise.', 1),

('cis3', 'Data Protection', '3.2', 'Establish and Maintain a Data Inventory', 'Establish and maintain a data inventory, based on the enterprise''s data management process. Inventory sensitive data, at a minimum. Review and update inventory annually, at a minimum, with a priority on sensitive data.', 1),

('cis3', 'Data Protection', '3.3', 'Configure Data Access Control Lists', 'Configure data access control lists based on a user''s need to know. Apply data access control lists, also known as access permissions, to local and remote file systems, databases, and applications.', 1),

('cis3', 'Data Protection', '3.4', 'Enforce Data Retention', 'Retain data according to the enterprise''s data management process. Data retention must include both minimum and maximum timelines.', 1),

('cis3', 'Data Protection', '3.5', 'Securely Dispose of Data', 'Securely dispose of data as outlined in the enterprise''s data management process. Ensure the disposal process and method are commensurate with the data sensitivity.', 1),

('cis3', 'Data Protection', '3.6', 'Encrypt Data on End-User Devices', 'Encrypt data on end-user devices containing sensitive data. Example implementations can include: Windows BitLocker, Apple FileVault, Linux dm-crypt.', 1);